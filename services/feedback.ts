import { getAccessToken } from './supabaseClient';
import { fetchWithTimeout, RequestTimeoutError } from './httpTimeout';
import type { FeedbackPayload } from './feedbackShared';

/**
 * The optional technical details, exactly as they will be sent. The form shows
 * this object to the user before they tick the box, so keep it to what is here.
 */
export function collectTechnicalDetails(): Required<Pick<FeedbackPayload, 'appVersion' | 'page' | 'userAgent' | 'screen'>> {
    // A share link's slug grants access to someone's diagram, so it is never sent.
    const page = window.location.pathname.replace(/^\/s\/[^/]+\/?$/, '/s/[link]');
    const dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;
    return {
        appVersion: __APP_VERSION__,
        page,
        userAgent: navigator.userAgent,
        screen: `${window.screen.width}x${window.screen.height}, window ${window.innerWidth}x${window.innerHeight}, ${dpr}x`,
    };
}

/**
 * Sends feedback to our own backend (POST /api/feedback). If the user is
 * signed in, their session token goes along so the report is linked to their
 * account. Returns {} on success, or { error } with a message to show.
 */
export async function sendFeedback(payload: FeedbackPayload): Promise<{ error?: string }> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = await getAccessToken().catch(() => null);
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
        const res = await fetchWithTimeout('/api/feedback', {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => null) as { ok?: boolean; error?: string } | null;
        if (!res.ok || !data?.ok) {
            return { error: data?.error || 'Feedback could not be sent right now. Please try again later.' };
        }
        return {};
    } catch (err) {
        if (err instanceof RequestTimeoutError) return { error: err.message };
        return { error: 'Could not reach the server. Check your connection and try again.' };
    }
}
