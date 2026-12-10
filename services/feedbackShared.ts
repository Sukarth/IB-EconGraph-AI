/**
 * Limits for in-app feedback, shared by the form (components/FeedbackButton.tsx)
 * and the endpoint that stores it (api/feedback.ts), so the counter the user
 * sees and the check the server makes can never disagree.
 * The database repeats the length limits as CHECK constraints (supabase/schema.sql).
 */

export const FEEDBACK_KINDS = ['bug', 'idea', 'other'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

/** Text fields are in characters, as the form's counter and maxLength count them. */
export const FEEDBACK_LIMITS = {
    message: 4000,
    email: 254,
    page: 200,
    appVersion: 32,
    userAgent: 512,
    screen: 64,
    /** UTF-8 bytes of JSON for an attached diagram. Real diagrams are a few KB. */
    diagramBytes: 64_000,
} as const;

/**
 * UTF-8 bytes of a whole request body. Room for a full-size diagram plus a
 * 4,000-character message in any script (up to 12 KB of UTF-8, more if JSON
 * has to escape characters) and the small fields. The form measures the real
 * body against this before sending, so it can say which part is too big.
 */
export const MAX_BODY_BYTES = 96_000;

/** UTF-8 length of a string, the unit both the network and the database count in. */
export function utf8Bytes(text: string): number {
    return new TextEncoder().encode(text).length;
}

/** What the browser sends to POST /api/feedback. */
export interface FeedbackPayload {
    kind: FeedbackKind;
    message: string;
    email?: string;
    /** Only present when "Include technical details" is ticked. */
    page?: string;
    appVersion?: string;
    userAgent?: string;
    screen?: string;
    /** Only present when "Attach the current diagram" is ticked. */
    diagram?: unknown;
    /** Honeypot: hidden from people, so anything in it came from a bot. */
    website?: string;
}
