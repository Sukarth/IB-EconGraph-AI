import React from 'react';

/**
 * Custom hover cards ("tooltips").
 *
 * Every hook instance drives ONE shared tooltip element that lives directly in
 * document.body, so at most one card can ever be visible. Callers only call
 * showTooltip(anchor, text) on mouseenter (or keyboard focus) and hideTooltip on
 * mouseleave (or blur); the hook itself hides the card whenever those events
 * cannot be trusted to arrive:
 *
 * - the anchor is removed or re-rendered under the cursor (no mouseleave fires),
 * - the pointer is no longer over the anchor (checked on every pointer move and
 *   on a short interval while a card is pending or visible),
 * - any click/pointerdown, key press, scroll, wheel, resize, drag, touch,
 *   window blur, tab switch or history navigation,
 * - the pointer leaves the window,
 * - the component that owns the card unmounts.
 *
 * It never shows a card for a detached or zero-size anchor (which used to put
 * the card in the top-left corner of the page), and ignores the emulated
 * mouseenter that touch devices fire on tap.
 */

export type TooltipPlacement = 'left' | 'right' | 'top' | 'bottom';

interface UsePortalTooltipOptions {
    /** Delay in ms before tooltip appears. Default: 400 */
    delay?: number;
    /** Default placement relative to anchor. Default: 'right' */
    placement?: TooltipPlacement;
}

const TOOLTIP_ID = 'app-hover-tooltip';
const OFFSET = 8;
const WATCH_INTERVAL_MS = 150;

interface ActiveTooltip {
    owner: number;
    anchor: HTMLElement;
    placement: TooltipPlacement;
    visible: boolean;
}

let tooltipEl: HTMLDivElement | null = null;
let textEl: HTMLDivElement | null = null;
let active: ActiveTooltip | null = null;
let showTimer: ReturnType<typeof setTimeout> | null = null;
let watchTimer: ReturnType<typeof setInterval> | null = null;
let listenersAttached = false;
let trackingInstalled = false;
/** Pointer type of the most recent pointer event ('mouse', 'touch' or 'pen'). */
let lastPointerType = 'mouse';
/** Anchor that was just clicked: don't show its card again until the pointer leaves it. */
let suppressedAnchor: HTMLElement | null = null;
/**
 * True while the user is moving focus with Tab. Focus that a dialog hands back on
 * close is also :focus-visible after a key press (Escape), but should not pop a card.
 */
let tabbing = false;
let nextOwnerId = 1;

function ensureElement(): HTMLDivElement {
    if (tooltipEl && tooltipEl.isConnected && textEl) return tooltipEl;
    // Reuse an element left behind by a hot reload instead of stacking a second one.
    const existing = document.getElementById(TOOLTIP_ID) as HTMLDivElement | null;
    const el = existing ?? document.createElement('div');
    el.id = TOOLTIP_ID;
    el.setAttribute('role', 'tooltip');
    el.setAttribute('aria-hidden', 'true');
    el.className = 'fixed z-[9999] pointer-events-none';
    el.style.top = '0px';
    el.style.left = '0px';
    el.style.opacity = '0';
    el.style.transition = 'opacity 250ms ease-in-out';
    el.style.willChange = 'opacity';
    el.replaceChildren();
    const inner = document.createElement('div');
    inner.className = 'px-2.5 py-2.5 bg-gray-700 text-white text-xs rounded-xl whitespace-pre-wrap shadow-lg';
    el.appendChild(inner);
    if (!el.isConnected) document.body.appendChild(el);
    tooltipEl = el;
    textEl = inner;
    return el;
}

/** The anchor has keyboard focus that the user moved there with Tab. */
function isFocusVisible(el: HTMLElement): boolean {
    if (!tabbing) return false;
    try {
        return el.matches(':focus-visible');
    } catch {
        return false;
    }
}

function isHoveredByMouse(el: HTMLElement): boolean {
    return lastPointerType === 'mouse' && el.matches(':hover');
}

/** Whether the card for this anchor may be (or stay) visible right now. */
function anchorIsEngaged(anchor: HTMLElement): boolean {
    if (!anchor.isConnected) return false;
    return isHoveredByMouse(anchor) || isFocusVisible(anchor);
}

/** Positions the card next to the anchor. Returns false if the anchor has no box. */
function positionTooltip(anchor: HTMLElement, placement: TooltipPlacement): boolean {
    const el = tooltipEl;
    if (!el) return false;
    const rect = anchor.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;

    let top: number, left: number, transform: string;
    switch (placement) {
        case 'left':
            top = rect.top + rect.height / 2;
            left = rect.left - OFFSET;
            transform = 'translateY(-50%) translateX(-100%)';
            break;
        case 'top':
            top = rect.top - OFFSET;
            left = rect.left + rect.width / 2;
            transform = 'translateX(-50%) translateY(-100%)';
            break;
        case 'bottom':
            top = rect.bottom + OFFSET;
            left = rect.left + rect.width / 2;
            transform = 'translateX(-50%)';
            break;
        case 'right':
        default:
            top = rect.top + rect.height / 2;
            left = rect.right + OFFSET;
            transform = 'translateY(-50%)';
            break;
    }

    el.style.top = `${top}px`;
    el.style.left = `${left}px`;
    el.style.transform = transform;
    return true;
}

function hide() {
    if (showTimer) {
        clearTimeout(showTimer);
        showTimer = null;
    }
    if (watchTimer) {
        clearInterval(watchTimer);
        watchTimer = null;
    }
    detachListeners();
    active = null;
    if (tooltipEl) tooltipEl.style.opacity = '0';
}

/** Hide, and keep the clicked anchor's card from coming straight back. */
function hideAndSuppress() {
    if (active) suppressedAnchor = active.anchor;
    hide();
}

function watch() {
    if (!active) return hide();
    if (!anchorIsEngaged(active.anchor)) return hide();
    // Follow the anchor if the layout moved it; hide if it collapsed.
    if (active.visible && !positionTooltip(active.anchor, active.placement)) hide();
}

function onPointerMove(e: PointerEvent) {
    if (!active) return;
    const { anchor } = active;
    if (!anchor.isConnected) return hide();
    if (e.pointerType !== 'mouse') return hide();
    const target = e.target as Node | null;
    if (target && anchor.contains(target)) return;
    // The pointer is somewhere else: a mouseleave was missed (or is about to fire).
    if (!isFocusVisible(anchor)) hide();
}

function onMouseOut(e: MouseEvent) {
    // relatedTarget is null when the pointer leaves the window. A card opened from
    // the keyboard stays until focus moves.
    if (!e.relatedTarget && !(active && isFocusVisible(active.anchor))) hide();
}

function onFocusOut(e: FocusEvent) {
    if (!active) return;
    const target = e.target as Node | null;
    if (target && active.anchor.contains(target) && !isHoveredByMouse(active.anchor)) hide();
}

function onVisibilityChange() {
    if (document.visibilityState !== 'visible') hide();
}

const captureOpts: AddEventListenerOptions = { capture: true, passive: true };

function attachListeners() {
    if (listenersAttached) return;
    listenersAttached = true;
    document.addEventListener('pointerdown', hideAndSuppress, captureOpts);
    document.addEventListener('pointermove', onPointerMove, captureOpts);
    document.addEventListener('pointerover', onPointerMove, captureOpts);
    document.addEventListener('mouseout', onMouseOut, captureOpts);
    document.addEventListener('focusout', onFocusOut, captureOpts);
    document.addEventListener('keydown', hide, captureOpts);
    document.addEventListener('dragstart', hide, captureOpts);
    document.addEventListener('touchstart', hide, captureOpts);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('scroll', hide, captureOpts);
    window.addEventListener('wheel', hide, captureOpts);
    window.addEventListener('resize', hide);
    window.addEventListener('blur', hide);
    window.addEventListener('popstate', hide);
}

function detachListeners() {
    if (!listenersAttached) return;
    listenersAttached = false;
    document.removeEventListener('pointerdown', hideAndSuppress, captureOpts);
    document.removeEventListener('pointermove', onPointerMove, captureOpts);
    document.removeEventListener('pointerover', onPointerMove, captureOpts);
    document.removeEventListener('mouseout', onMouseOut, captureOpts);
    document.removeEventListener('focusout', onFocusOut, captureOpts);
    document.removeEventListener('keydown', hide, captureOpts);
    document.removeEventListener('dragstart', hide, captureOpts);
    document.removeEventListener('touchstart', hide, captureOpts);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('scroll', hide, captureOpts);
    window.removeEventListener('wheel', hide, captureOpts);
    window.removeEventListener('resize', hide);
    window.removeEventListener('blur', hide);
    window.removeEventListener('popstate', hide);
}

/** Always-on, passive tracking of the input in use and of the clicked anchor. */
function installTracking() {
    if (trackingInstalled) return;
    trackingInstalled = true;
    const track = (e: PointerEvent) => {
        lastPointerType = e.pointerType || 'mouse';
        if (e.type === 'pointerdown') tabbing = false;
        if (suppressedAnchor) {
            const target = e.target as Node | null;
            if (!suppressedAnchor.isConnected || !target || !suppressedAnchor.contains(target)) {
                suppressedAnchor = null;
            }
        }
    };
    document.addEventListener('pointerover', track, captureOpts);
    document.addEventListener('pointerdown', track, captureOpts);
    document.addEventListener('keydown', (e: KeyboardEvent) => { tabbing = e.key === 'Tab'; }, captureOpts);
}

function show(owner: number, anchor: HTMLElement, text: string, placement: TooltipPlacement, delay: number) {
    // Touch and pen taps emulate mouseenter with no mouseleave to follow: never show for them,
    // unless the anchor was reached with the keyboard.
    if (lastPointerType !== 'mouse' && !isFocusVisible(anchor)) return;
    if (anchor === suppressedAnchor) return;
    if (!anchor.isConnected) return hide();

    if (showTimer) {
        clearTimeout(showTimer);
        showTimer = null;
    }

    // Hide the current card right away (prevents a stale position flash).
    const el = ensureElement();
    el.style.opacity = '0';

    active = { owner, anchor, placement, visible: false };
    attachListeners();
    if (!watchTimer) watchTimer = setInterval(watch, WATCH_INTERVAL_MS);

    showTimer = setTimeout(() => {
        showTimer = null;
        if (!active || active.anchor !== anchor) return;
        if (!anchorIsEngaged(anchor)) return hide();
        ensureElement();
        if (textEl) textEl.textContent = text;
        if (!positionTooltip(anchor, placement)) return hide();
        active.visible = true;
        el.style.opacity = '1';
    }, delay);
}

export function usePortalTooltip(options: UsePortalTooltipOptions = {}) {
    const { delay = 400, placement: defaultPlacement = 'right' } = options;

    const ownerRef = React.useRef(0);
    if (ownerRef.current === 0) ownerRef.current = nextOwnerId++;

    React.useEffect(() => {
        installTracking();
        const owner = ownerRef.current;
        return () => {
            // The owning component went away: its card must not outlive it.
            if (active && active.owner === owner) hide();
        };
    }, []);

    const showTooltip = React.useCallback(
        (anchor: HTMLElement, text: string, placement?: TooltipPlacement) => {
            show(ownerRef.current, anchor, text, placement || defaultPlacement, delay);
        },
        [delay, defaultPlacement]
    );

    const hideTooltip = React.useCallback(() => {
        if (active && active.owner === ownerRef.current) hide();
    }, []);

    return { showTooltip, hideTooltip };
}
