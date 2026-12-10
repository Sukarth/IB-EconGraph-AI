import React, { useEffect, useId, useMemo, useState } from 'react';
import { Bug, Check, Lightbulb, Loader2, MessageSquare, AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { useAuth } from '../services/auth';
import { isCloudConfigured } from '../services/supabaseClient';
import { collectTechnicalDetails, sendFeedback } from '../services/feedback';
import { FEEDBACK_LIMITS, MAX_BODY_BYTES, utf8Bytes, type FeedbackKind, type FeedbackPayload } from '../services/feedbackShared';
import type { DiagramData } from '../types';

const KINDS: { value: FeedbackKind; label: string; icon: React.ReactNode }[] = [
    { value: 'bug', label: 'Bug', icon: <Bug className="w-4 h-4" /> },
    { value: 'idea', label: 'Idea', icon: <Lightbulb className="w-4 h-4" /> },
    { value: 'other', label: 'Other', icon: <MessageSquare className="w-4 h-4" /> },
];

const PLACEHOLDER: Record<FeedbackKind, string> = {
    bug: 'What happened, and what did you expect? Steps to reproduce help a lot.',
    idea: 'What would you like the app to do?',
    other: 'What would you like to tell us?',
};

interface FeedbackModalProps {
    isOpen: boolean;
    onClose: () => void;
    /** The diagram open in the editor, if any. Offered as an opt-in attachment. */
    getDiagram?: () => DiagramData | null | undefined;
}

/**
 * Private feedback form. Everything goes to our own backend (api/feedback.ts),
 * never to a third party from the browser, and nothing beyond the message is
 * sent unless the user ticks a box that shows exactly what it adds.
 */
export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose, getDiagram }) => {
    const { user } = useAuth();
    const ids = useId();
    const [kind, setKind] = useState<FeedbackKind>('bug');
    const [message, setMessage] = useState('');
    const [email, setEmail] = useState('');
    const [website, setWebsite] = useState(''); // honeypot
    const [includeDetails, setIncludeDetails] = useState(false);
    const [attachDiagram, setAttachDiagram] = useState(false);
    const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
    const [error, setError] = useState<string | null>(null);

    // Read once per opening, so the preview matches what is sent.
    const details = useMemo(() => (isOpen ? collectTechnicalDetails() : null), [isOpen]);
    const diagram = useMemo(() => (isOpen ? getDiagram?.() ?? null : null), [isOpen, getDiagram]);
    // In UTF-8 bytes, as the server measures it.
    const diagramBytes = useMemo(() => (diagram ? utf8Bytes(JSON.stringify(diagram)) : 0), [diagram]);
    const diagramTooLarge = diagramBytes > FEEDBACK_LIMITS.diagramBytes;

    // A fresh form each time, except that a failed send keeps the text.
    useEffect(() => {
        if (!isOpen) return;
        // Closed and reopened while a send is still in flight: keep showing it,
        // or Send would be enabled again and the same feedback sent twice.
        if (status === 'sending') return;
        if (status === 'sent') {
            setMessage('');
            setEmail('');
            setWebsite('');
            setIncludeDetails(false);
            setAttachDiagram(false);
            setKind('bug');
        }
        setStatus('idle');
        setError(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    const trimmed = message.trim();
    const canSend = status !== 'sending' && trimmed.length > 0 && message.length <= FEEDBACK_LIMITS.message;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSend) return;
        const payload: FeedbackPayload = { kind, message: trimmed };
        if (email.trim()) payload.email = email.trim();
        if (website) payload.website = website;
        if (includeDetails && details) Object.assign(payload, details);
        const withDiagram = attachDiagram && diagram && !diagramTooLarge;
        if (withDiagram) payload.diagram = diagram;
        // The same byte count the server checks, so the user hears which part
        // to cut instead of getting a generic refusal.
        if (utf8Bytes(JSON.stringify(payload)) > MAX_BODY_BYTES) {
            setError(withDiagram
                ? 'This is too much to send at once. Untick "Attach the current diagram", or shorten your message.'
                : 'This is too much to send at once. Please shorten your message.');
            return;
        }
        setStatus('sending');
        setError(null);
        const result = await sendFeedback(payload);
        if (result.error) {
            setError(result.error);
            setStatus('idle');
        } else {
            setStatus('sent');
        }
    };

    const counterId = `${ids}-counter`;
    const privacyId = `${ids}-privacy`;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Send feedback" size="lg">
            {status === 'sent' ? (
                <div className="text-center py-4" role="status">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-green-100 flex items-center justify-center">
                        <Check className="w-6 h-6 text-green-600" />
                    </div>
                    <p className="font-medium text-gray-900">Thank you! Your feedback was sent.</p>
                    <p className="text-sm text-gray-500 mt-1">
                        {email.trim() ? 'If it needs a reply, we will write to the address you gave.' : 'We read every message.'}
                    </p>
                    <button
                        type="button"
                        onClick={onClose}
                        autoFocus
                        className="mt-5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                    >
                        Close
                    </button>
                </div>
            ) : (
                // The fields scroll and the actions stay in view, so a short
                // window never hides the send button.
                <form onSubmit={handleSubmit} className="flex flex-col max-h-[calc(100vh-9rem)]" noValidate>
                    <div className="space-y-4 overflow-y-auto min-h-0 -m-1 p-1">
                    <p className="text-sm text-gray-600">
                        Found a bug or have an idea? This goes privately to the developer, not anywhere
                        public, and you do not need a GitHub account.
                    </p>

                    <fieldset>
                        <legend className="block text-sm font-medium text-gray-700 mb-1.5">Type</legend>
                        <div className="flex gap-2">
                            {KINDS.map((k) => (
                                <label key={k.value} className="flex-1 cursor-pointer">
                                    <input
                                        type="radio"
                                        name={`${ids}-kind`}
                                        value={k.value}
                                        checked={kind === k.value}
                                        onChange={() => setKind(k.value)}
                                        className="sr-only peer"
                                    />
                                    <span className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-medium transition-colors border-gray-200 text-gray-600 hover:bg-gray-50 peer-checked:border-blue-500 peer-checked:bg-blue-50 peer-checked:text-blue-700 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-300">
                                        {k.icon}
                                        {k.label}
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <div>
                        <label htmlFor={`${ids}-message`} className="block text-sm font-medium text-gray-700 mb-1.5">
                            Message <span className="text-red-600" aria-hidden="true">*</span>
                        </label>
                        <textarea
                            id={`${ids}-message`}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            maxLength={FEEDBACK_LIMITS.message}
                            required
                            aria-required="true"
                            aria-describedby={counterId}
                            rows={5}
                            autoFocus
                            placeholder={PLACEHOLDER[kind]}
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm resize-y"
                        />
                        <p id={counterId} className="text-xs text-gray-500 text-right mt-1">
                            {message.length} / {FEEDBACK_LIMITS.message} characters
                        </p>
                    </div>

                    <div>
                        <label htmlFor={`${ids}-email`} className="block text-sm font-medium text-gray-700 mb-1.5">
                            Email for a reply <span className="font-normal text-gray-500">(optional)</span>
                        </label>
                        <input
                            id={`${ids}-email`}
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            maxLength={FEEDBACK_LIMITS.email}
                            autoComplete="email"
                            placeholder="Leave empty to stay anonymous"
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm"
                        />
                    </div>

                    {/* Honeypot: hidden from people and assistive tech, so only a bot fills it. */}
                    <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
                        <label htmlFor={`${ids}-website`}>Website</label>
                        <input
                            id={`${ids}-website`}
                            type="text"
                            name="website"
                            tabIndex={-1}
                            autoComplete="off"
                            value={website}
                            onChange={(e) => setWebsite(e.target.value)}
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={includeDetails}
                                onChange={(e) => setIncludeDetails(e.target.checked)}
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>Include technical details <span className="text-gray-500">(helps us fix bugs)</span></span>
                        </label>
                        {includeDetails && details && (
                            <dl className="ml-6 text-xs bg-gray-50 border border-gray-200 rounded-lg p-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                                <dt className="text-gray-500">App version</dt><dd className="text-gray-800 break-all">{details.appVersion}</dd>
                                <dt className="text-gray-500">Page</dt><dd className="text-gray-800 break-all">{details.page}</dd>
                                <dt className="text-gray-500">Browser</dt><dd className="text-gray-800 break-all">{details.userAgent}</dd>
                                <dt className="text-gray-500">Screen</dt><dd className="text-gray-800 break-all">{details.screen}</dd>
                            </dl>
                        )}

                        {diagram && (
                            <>
                                <label className={`flex items-start gap-2 text-sm ${diagramTooLarge ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 cursor-pointer'}`}>
                                    <input
                                        type="checkbox"
                                        checked={attachDiagram && !diagramTooLarge}
                                        disabled={diagramTooLarge}
                                        onChange={(e) => setAttachDiagram(e.target.checked)}
                                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    <span>
                                        Attach the current diagram
                                        {diagramTooLarge
                                            ? <span className="text-gray-500"> (too large to attach)</span>
                                            : <span className="text-gray-500"> (its curves, labels and text, so we can see the problem)</span>}
                                    </span>
                                </label>
                                {attachDiagram && !diagramTooLarge && (
                                    <p className="ml-6 text-xs text-gray-500">
                                        Sends the data of &ldquo;{diagram.title || 'Untitled'}&rdquo; ({(diagramBytes / 1000).toFixed(1)} KB). Your
                                        other diagrams and your AI chat are never sent.
                                    </p>
                                )}
                            </>
                        )}
                    </div>

                    {user && (
                        <p className="text-xs text-gray-500">You are signed in, so this will be linked to your account.</p>
                    )}
                    </div>

                    {/* Outside the scrolling area so the error is seen next to the button that caused it. */}
                    {error && (
                        <div role="alert" className="mt-4 flex items-start gap-2 text-sm p-3 rounded-lg bg-red-50 text-red-700">
                            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                            {error}
                        </div>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 mt-4 border-t border-gray-100">
                        <p id={privacyId} className="text-xs text-gray-500">
                            Only the developer sees this. What we keep and for how long:{' '}
                            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 underline">
                                Privacy Policy
                            </a>
                        </p>
                        <div className="flex justify-end gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={!canSend}
                                aria-describedby={privacyId}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed rounded-lg transition-colors"
                            >
                                {status === 'sending' && <Loader2 className="w-4 h-4 animate-spin" />}
                                {status === 'sending' ? 'Sending...' : 'Send feedback'}
                            </button>
                        </div>
                    </div>
                </form>
            )}
        </Modal>
    );
};

interface FeedbackButtonProps {
    className?: string;
    children: React.ReactNode;
    /** Accessible name, needed when the button shows only an icon. */
    label?: string;
    getDiagram?: () => DiagramData | null | undefined;
}

/**
 * Opens the feedback form. Renders nothing when this deployment has no
 * Supabase backend, like the other cloud features, so a zero-config fork
 * shows no button that cannot work.
 */
const FeedbackButton: React.FC<FeedbackButtonProps> = ({ className, children, label, getDiagram }) => {
    const [open, setOpen] = useState(false);
    if (!isCloudConfigured) return null;
    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label={label}
                title={label}
                aria-haspopup="dialog"
                className={className}
            >
                {children}
            </button>
            <FeedbackModal isOpen={open} onClose={() => setOpen(false)} getDiagram={getDiagram} />
        </>
    );
};

export default FeedbackButton;
