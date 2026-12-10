import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdmin, getUserFromRequest } from './_lib/supabaseAdmin.js';
import { notifyDiscord } from './_lib/discord.js';
import {
    FEEDBACK_KINDS, FEEDBACK_LIMITS, MAX_BODY_BYTES, utf8Bytes, type FeedbackKind,
} from '../services/feedbackShared.js';

/**
 * Stores a bug report or suggestion from the in-app feedback form in our own
 * Supabase (table `feedback`, see supabase/schema.sql). No third-party service
 * is involved. Works signed out; a valid Bearer token links the row to the
 * account, an invalid or missing one simply leaves it anonymous. If
 * FEEDBACK_DISCORD_WEBHOOK_URL is set, the operator also gets a Discord ping
 * that carries no submitted content (api/_lib/discord.ts).
 *
 * Abuse controls, all server-side because the client is public:
 *  - only `Content-Type: application/json` is accepted. A cross-site page can
 *    send that only after a CORS preflight, which this endpoint never answers,
 *    so another origin's form or no-cors fetch cannot submit (Vercel would
 *    otherwise parse a urlencoded form body into an object);
 *  - every field is type-checked and length-capped, and the whole body is
 *    capped in UTF-8 bytes (413 past MAX_BODY_BYTES);
 *  - a honeypot field that people never see: a request that fills it gets a
 *    normal-looking success and is dropped;
 *  - rate limits and storage budgets, checked and applied together with the
 *    insert in one locked transaction by the submit_feedback() SQL function,
 *    so concurrent requests cannot slip past them. A signed-in sender is
 *    limited per account; a signed-out one per network, identified by an HMAC
 *    of their IP address (IPv6 by its /64) keyed with the server secret, so the
 *    raw address is never stored. The hash is cleared after about a day by
 *    prune_feedback().
 */

/** Signed in: submissions per account per rolling hour. */
export const PER_USER_HOURLY_LIMIT = 5;
/**
 * Signed out: submissions per network (hashed IP) per rolling hour. Higher
 * than per account because a whole school can share one public address.
 */
export const PER_NETWORK_HOURLY_LIMIT = 10;
/** Submissions accepted from everyone together per rolling hour. */
export const GLOBAL_HOURLY_LIMIT = 60;
/** Bytes one sender (account, or network when signed out) may store per rolling day. */
export const SENDER_DAILY_BYTES = 1_000_000;
/** Bytes everyone together may store per rolling day. */
export const GLOBAL_DAILY_BYTES = 3_000_000;
/**
 * Bytes the whole feedback table may hold (rows are deleted after 12 months).
 * Keeps a flood of junk from filling the shared database, which on Supabase's
 * free tier would make sync, shares and AI metering read-only for everyone.
 */
export const TOTAL_STORED_BYTES = 50_000_000;

const NOT_CONFIGURED = 'Feedback is not available on this deployment.';
const UNAVAILABLE = 'Feedback could not be sent right now. Please try again later.';
const TOO_LARGE = 'That is too much to send at once. Please shorten your message, or untick "Attach the current diagram".';

type Fields = {
    kind: FeedbackKind;
    message: string;
    email: string | null;
    page: string | null;
    app_version: string | null;
    user_agent: string | null;
    screen: string | null;
    diagram: Record<string, unknown> | null;
};

class BadRequest extends Error {
    constructor(message: string, readonly status = 400) {
        super(message);
    }
}

function header(req: VercelRequest, name: string): string {
    const value = req.headers[name];
    return (Array.isArray(value) ? value[0] : value) ?? '';
}

/** An optional short string: absent or blank becomes null, longer than `max` is cut. */
function optionalText(value: unknown, max: number): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') throw new BadRequest('Invalid request.');
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, max) : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validate(body: Record<string, unknown>): Fields {
    const kind = body.kind;
    if (typeof kind !== 'string' || !(FEEDBACK_KINDS as readonly string[]).includes(kind)) {
        throw new BadRequest('Please choose what kind of feedback this is.');
    }

    if (typeof body.message !== 'string' || !body.message.trim()) {
        throw new BadRequest('Please write a message.');
    }
    const message = body.message.trim();
    if (message.length > FEEDBACK_LIMITS.message) {
        throw new BadRequest(`Please keep your message under ${FEEDBACK_LIMITS.message} characters.`, 413);
    }

    // Rejected rather than cut: a truncated address would be a wrong one.
    let email: string | null = null;
    if (body.email !== undefined && body.email !== null) {
        if (typeof body.email !== 'string') throw new BadRequest('Invalid request.');
        email = body.email.trim() || null;
        if (email && (email.length > FEEDBACK_LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
            throw new BadRequest('That email address does not look right. Leave it empty if you do not want a reply.');
        }
    }

    let diagram: Record<string, unknown> | null = null;
    if (body.diagram !== undefined && body.diagram !== null) {
        if (!isPlainObject(body.diagram)) throw new BadRequest('Invalid request.');
        if (utf8Bytes(JSON.stringify(body.diagram)) > FEEDBACK_LIMITS.diagramBytes) {
            throw new BadRequest('The attached diagram is too large to send. Untick "Attach the current diagram" and try again.', 413);
        }
        diagram = body.diagram;
    }

    return {
        kind: kind as FeedbackKind,
        message,
        email,
        page: optionalText(body.page, FEEDBACK_LIMITS.page),
        app_version: optionalText(body.appVersion, FEEDBACK_LIMITS.appVersion),
        user_agent: optionalText(body.userAgent, FEEDBACK_LIMITS.userAgent),
        screen: optionalText(body.screen, FEEDBACK_LIMITS.screen),
        diagram,
    };
}

/**
 * The sender's address as Vercel reports it. Vercel sets both headers itself
 * and overwrites anything the client sent, so neither can be spoofed there.
 */
function clientIp(req: VercelRequest): string {
    const real = header(req, 'x-real-ip').trim();
    if (real) return real;
    const forwarded = header(req, 'x-forwarded-for').split(',')[0]?.trim();
    if (forwarded) return forwarded;
    return req.socket?.remoteAddress || 'unknown';
}

/**
 * What a rate limit should treat as one sender. IPv4 as is. IPv6 by its /64
 * network: one connection is usually given a whole /64 and can rotate through
 * it freely, so the full address would be a new sender every time.
 */
export function senderNetwork(ip: string): string {
    let addr = ip.trim().toLowerCase();
    const zone = addr.indexOf('%');
    if (zone >= 0) addr = addr.slice(0, zone);
    if (!addr.includes(':')) return addr;
    const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(addr);
    if (mapped) return mapped[1];

    const parts = addr.split('::');
    if (parts.length > 2) return addr;
    const head = parts[0] ? parts[0].split(':') : [];
    const tail = parts.length === 2 && parts[1] ? parts[1].split(':') : [];
    const groups = parts.length === 2
        ? [...head, ...Array<string>(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail]
        : head;
    // Anything unusual (an embedded IPv4 tail, say) is simply used whole.
    if (groups.length !== 8 || !groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return addr;
    return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/**
 * Keyed hash of the sender's network, so rate limiting never needs the address
 * itself. The key is the Supabase secret (already required here, and never in
 * the database), so a leaked table cannot be reversed by hashing every IPv4
 * address. The UTC date is mixed in, so the same sender cannot be linked across
 * days even before prune_feedback() clears the hash.
 */
function hashSender(network: string, secret: string, daysAgo = 0): string {
    const day = new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);
    return createHmac('sha256', secret).update(`feedback:${day}:${network}`).digest('hex');
}

/** What submit_feedback() answers: stored, or which limit refused it. */
type SubmitResult = 'ok' | 'sender' | 'global' | 'storage';

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method not allowed' });
    }

    // Checked first so a deployment without a backend always answers the same
    // way. The form is hidden there anyway (see FeedbackButton).
    let admin: SupabaseClient;
    const secret = process.env.SUPABASE_SECRET_KEY;
    try {
        admin = getSupabaseAdmin();
    } catch {
        return res.status(503).json({ error: NOT_CONFIGURED });
    }
    if (!secret) return res.status(503).json({ error: NOT_CONFIGURED });

    // See the header comment: anything but JSON could come from another site.
    const mediaType = header(req, 'content-type').split(';', 1)[0].trim().toLowerCase();
    if (mediaType !== 'application/json') {
        return res.status(415).json({ error: 'Invalid request.' });
    }

    const declaredLength = Number.parseInt(header(req, 'content-length'), 10);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
        return res.status(413).json({ error: TOO_LARGE });
    }

    // Vercel parses the body lazily and throws on malformed JSON.
    let body: unknown;
    try {
        body = req.body;
    } catch {
        return res.status(400).json({ error: 'Invalid request.' });
    }
    if (!isPlainObject(body)) return res.status(400).json({ error: 'Invalid request.' });
    // Content-Length can be absent (chunked), so measure what actually arrived.
    if (utf8Bytes(JSON.stringify(body)) > MAX_BODY_BYTES) {
        return res.status(413).json({ error: TOO_LARGE });
    }

    // Looks like success, so a bot learns nothing from the response.
    if (typeof body.website === 'string' && body.website.trim() !== '') {
        return res.status(200).json({ ok: true });
    }

    let fields: Fields;
    try {
        fields = validate(body);
    } catch (err) {
        if (err instanceof BadRequest) return res.status(err.status).json({ error: err.message });
        throw err;
    }

    // Before the limits, which are per account for a signed-in sender. A bad or
    // expired token just means an anonymous submission.
    let userId: string | null = null;
    if (header(req, 'authorization')) {
        try {
            userId = (await getUserFromRequest(req))?.id ?? null;
        } catch (err) {
            console.warn('feedback: could not verify the session, storing anonymously', err);
        }
    }

    const network = senderNetwork(clientIp(req));
    const ipHash = hashSender(network, secret);
    let result: SubmitResult;
    try {
        const { data, error } = await admin.rpc('submit_feedback', {
            p_kind: fields.kind,
            p_message: fields.message,
            p_email: fields.email,
            p_user_id: userId,
            p_page: fields.page,
            p_app_version: fields.app_version,
            p_user_agent: fields.user_agent,
            p_screen: fields.screen,
            p_diagram: fields.diagram,
            p_ip_hash: ipHash,
            // Yesterday's hash too: the hash changes at midnight UTC, the
            // windows are rolling.
            p_sender_ip_hashes: [ipHash, hashSender(network, secret, 1)],
            p_sender_hourly_limit: userId ? PER_USER_HOURLY_LIMIT : PER_NETWORK_HOURLY_LIMIT,
            p_global_hourly_limit: GLOBAL_HOURLY_LIMIT,
            p_sender_daily_bytes: SENDER_DAILY_BYTES,
            p_global_daily_bytes: GLOBAL_DAILY_BYTES,
            p_total_bytes: TOTAL_STORED_BYTES,
        });
        if (error) throw error;
        result = data as SubmitResult;
    } catch (err) {
        // Most likely the feedback section of schema.sql has not been applied.
        console.error('feedback: submit_feedback failed', err);
        return res.status(503).json({ error: UNAVAILABLE });
    }

    if (result === 'sender' || result === 'global') {
        res.setHeader('Retry-After', '3600');
        return res.status(429).json({
            error: result === 'global'
                ? 'A lot of feedback is arriving right now. Please try again in an hour.'
                : userId
                    ? 'You have sent a lot of feedback recently. Please try again later.'
                    : 'A lot of feedback has been sent from your network recently. Please try again later, or sign in to send yours.',
        });
    }
    if (result !== 'ok') {
        // 'storage': the byte budgets are full, which is worth a look.
        console.error(`feedback: not stored (${String(result)}); the feedback table may be full of junk`);
        return res.status(503).json({ error: UNAVAILABLE });
    }

    // Optional content-free ping to the operator's Discord
    // (FEEDBACK_DISCORD_WEBHOOK_URL): only the kind leaves the database. Best
    // effort, and awaited because a serverless function may be frozen as soon
    // as it responds. It cannot fail the submission, which is stored.
    await notifyDiscord(fields.kind);

    return res.status(200).json({ ok: true });
}
