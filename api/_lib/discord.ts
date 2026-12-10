import { fetchWithTimeout } from '../../services/httpTimeout.js';

/**
 * Optional "new feedback" ping to the operator's private Discord channel,
 * through an incoming webhook (FEEDBACK_DISCORD_WEBHOOK_URL).
 *
 * Content-free on purpose: the message says only that feedback arrived, its
 * kind, and where to read it. The text, email, technical details, diagram, row
 * id and anything about the sender stay in our database, so nothing a user
 * submits ever reaches Discord. The database row is the record; this is best
 * effort and never fails a submission. Server-side only: users' browsers never
 * contact Discord.
 */

const NOTIFY_TIMEOUT_MS = 3000;

const KIND_LABEL: Record<string, string> = { bug: 'Bug', idea: 'Idea', other: 'Other' };
const KIND_COLOR: Record<string, number> = { bug: 0xef4444, idea: 0x3b82f6, other: 0x64748b };

/**
 * The configured webhook URL, or null when it is unset or not a Discord
 * webhook. Checked so a typo or a hostile value can never make the server post
 * somewhere else.
 */
export function discordWebhookUrl(raw = process.env.FEEDBACK_DISCORD_WEBHOOK_URL): string | null {
    const value = raw?.trim();
    if (!value) return null;
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return null;
    }
    const hostOk = ['discord.com', 'discordapp.com', 'ptb.discord.com', 'canary.discord.com'].includes(url.hostname);
    if (url.protocol !== 'https:' || !hostOk || url.port !== '' || url.username || url.password) return null;
    if (!/^\/api\/webhooks\/\d+\/[\w-]+\/?$/.test(url.pathname)) return null;
    return url.toString();
}

/**
 * Where the operator reads feedback: FEEDBACK_DASHBOARD_URL if it is a valid
 * https URL, otherwise the Supabase table editor of the project in
 * SUPABASE_URL (`https://<ref>.supabase.co`). The dashboard addresses tables by
 * an internal id, not by name, so the project's table editor is the most
 * specific stable link. Null when neither gives one (e.g. a custom domain).
 */
export function feedbackDashboardUrl(
    override = process.env.FEEDBACK_DASHBOARD_URL,
    supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
): string | null {
    if (override?.trim()) {
        try {
            const url = new URL(override.trim());
            if (url.protocol === 'https:') return url.toString();
        } catch {
            // fall through to the derived link
        }
    }
    if (!supabaseUrl) return null;
    try {
        const match = new URL(supabaseUrl).hostname.match(/^([a-z0-9]{20})\.supabase\.co$/);
        return match ? `https://supabase.com/dashboard/project/${match[1]}/editor` : null;
    } catch {
        return null;
    }
}

export function buildDiscordPayload(kind: string, dashboardUrl: string | null) {
    const label = KIND_LABEL[kind] ?? 'Other';
    return {
        username: 'EconGraph feedback',
        // Nothing in this message comes from a user, but never ping anyone.
        allowed_mentions: { parse: [] as string[] },
        embeds: [{
            title: 'New feedback received',
            description: `Kind: ${label}`
                + (dashboardUrl ? `\n[Open the feedback table in Supabase](${dashboardUrl})` : ''),
            color: KIND_COLOR[kind] ?? KIND_COLOR.other,
            timestamp: new Date().toISOString(),
        }],
    };
}

/** Posts the ping if a valid webhook is configured. Never throws. */
export async function notifyDiscord(kind: string): Promise<void> {
    const url = discordWebhookUrl();
    if (!url) return;
    try {
        const res = await fetchWithTimeout(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildDiscordPayload(kind, feedbackDashboardUrl())),
        }, NOTIFY_TIMEOUT_MS);
        if (!res.ok) console.warn(`feedback: Discord notification failed with HTTP ${res.status}`);
    } catch (err) {
        // The message only: the webhook URL is a secret and must not be logged.
        console.warn('feedback: Discord notification failed', (err as Error)?.message ?? String(err));
    }
}
