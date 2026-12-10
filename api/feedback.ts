import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHmac } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdmin, getUserFromRequest } from './_lib/supabaseAdmin.js';
import { notifyDiscord } from './_lib/discord.js';
import { FEEDBACK_KINDS, FEEDBACK_LIMITS, type FeedbackKind } from '../services/feedbackShared.js';

/**
 * Stores a bug report or suggestion from the in-app feedback form in our own
 * Supabase (table `feedback`, see supabase/schema.sql). No third-party service
 * is involved. Works signed out; a valid Bearer token links the row to the
 * account, an invalid or missing one simply leaves it anonymous. If
 * FEEDBACK_DISCORD_WEBHOOK_URL is set, the operator also gets a Discord ping
 * that carries no submitted content (api/_lib/discord.ts).
 *
 * Abuse controls, all server-side because the client is public:
 *  - every field is type-checked and length-capped, and the whole body is
 *    capped (413 past MAX_BODY_BYTES);
 *  - a honeypot field that people never see: a request that fills it gets a
 *    normal-looking success and is dropped;
 *  - a rate limit per sender and an overall one per hour. The sender is an
 *    HMAC of their IP address keyed with the server secret, so the raw address
 *    is never stored; the hash itself is cleared after a day by prune_feedback().
 *
 * The body must parse as a JSON object. A cross-site page can only send JSON
 * after a CORS preflight, which this endpoint never answers, so it cannot be
 * driven from another origin's form.
 */

/** Room for a full message plus a maximum-size diagram and the small fields. */
export const MAX_BODY_BYTES = 80_000;
/** Submissions accepted per sender (hashed IP) per rolling hour. */
export const PER_SENDER_HOURLY_LIMIT = 5;
/** Submissions accepted from everyone together per rolling hour. */
export const GLOBAL_HOURLY_LIMIT = 60;

const NOT_CONFIGURED = 'Feedback is not available on this deployment.';
const UNAVAILABLE = 'Feedback could not be sent right now. Please try again later.';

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
        if (JSON.stringify(body.diagram).length > FEEDBACK_LIMITS.diagram) {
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
 * Keyed hash of the sender's IP, so rate limiting never needs the address
 * itself. The key is the Supabase secret (already required here, and never in
 * the database), so a leaked table cannot be reversed by hashing every IPv4
 * address. The UTC date is mixed in, so the same sender cannot be linked across
 * days even before prune_feedback() clears the hash.
 */
function hashIp(ip: string, secret: string): string {
    const day = new Date().toISOString().slice(0, 10);
    return createHmac('sha256', secret).update(`feedback:${day}:${ip}`).digest('hex');
}

async function isRateLimited(admin: SupabaseClient, ipHash: string): Promise<boolean> {
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const [sender, everyone] = await Promise.all([
        admin.from('feedback').select('id', { count: 'exact', head: true })
            .eq('ip_hash', ipHash).gte('created_at', since),
        admin.from('feedback').select('id', { count: 'exact', head: true })
            .gte('created_at', since),
    ]);
    if (sender.error) throw sender.error;
    if (everyone.error) throw everyone.error;
    return (sender.count ?? 0) >= PER_SENDER_HOURLY_LIMIT || (everyone.count ?? 0) >= GLOBAL_HOURLY_LIMIT;
}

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

    const declaredLength = Number.parseInt(header(req, 'content-length'), 10);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
        return res.status(413).json({ error: 'That is too much to send at once. Please shorten your message.' });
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
    if (JSON.stringify(body).length > MAX_BODY_BYTES) {
        return res.status(413).json({ error: 'That is too much to send at once. Please shorten your message.' });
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

    const ipHash = hashIp(clientIp(req), secret);
    try {
        if (await isRateLimited(admin, ipHash)) {
            res.setHeader('Retry-After', '3600');
            return res.status(429).json({
                error: 'You have sent a lot of feedback in the last hour. Please try again later.',
            });
        }
    } catch (err) {
        // Most likely the feedback table has not been created on this database.
        console.error('feedback: rate-limit check failed', err);
        return res.status(503).json({ error: UNAVAILABLE });
    }

    // Optional: a bad or expired token just means an anonymous submission.
    let userId: string | null = null;
    if (header(req, 'authorization')) {
        try {
            userId = (await getUserFromRequest(req))?.id ?? null;
        } catch (err) {
            console.warn('feedback: could not verify the session, storing anonymously', err);
        }
    }

    const { error } = await admin.from('feedback').insert({ ...fields, user_id: userId, ip_hash: ipHash });
    if (error) {
        console.error('feedback: insert failed', error);
        return res.status(503).json({ error: UNAVAILABLE });
    }

    // Both best effort, and awaited because a serverless function may be frozen
    // as soon as it responds. Neither can fail the submission, which is stored.
    await Promise.all([
        // Retention (12 months) and clearing day-old IP hashes. The DB
        // keepalive workflow (every ~5 days) runs it too, so one failure here
        // loses nothing.
        (async () => {
            try {
                const { error: pruneError } = await admin.rpc('prune_feedback');
                if (pruneError) console.warn('feedback: prune failed', pruneError);
            } catch (err) {
                console.warn('feedback: prune failed', err);
            }
        })(),
        // Optional content-free ping to the operator's Discord
        // (FEEDBACK_DISCORD_WEBHOOK_URL): only the kind leaves the database.
        notifyDiscord(fields.kind),
    ]);

    return res.status(200).json({ ok: true });
}
