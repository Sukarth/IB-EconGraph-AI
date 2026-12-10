/**
 * Limits for in-app feedback, shared by the form (components/FeedbackButton.tsx)
 * and the endpoint that stores it (api/feedback.ts), so the counter the user
 * sees and the check the server makes can never disagree.
 * The database repeats the length limits as CHECK constraints (supabase/schema.sql).
 */

export const FEEDBACK_KINDS = ['bug', 'idea', 'other'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_LIMITS = {
    message: 4000,
    email: 254,
    page: 200,
    appVersion: 32,
    userAgent: 512,
    screen: 64,
    /** Characters of JSON for an attached diagram. Real diagrams are a few KB. */
    diagram: 64_000,
} as const;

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
