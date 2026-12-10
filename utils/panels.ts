/**
 * Multi-panel figures: the market beside the firm, monopoly beside perfect
 * competition, total revenue above marginal revenue. A DiagramData is itself
 * the first panel; `panels` holds the others and `panelLinks` the dashed lines
 * carrying a shared value (P_e) from one panel into another.
 *
 * Everything that draws a diagram (editor, thumbnails, export) lays the
 * figure out with figureLayout: each panel is an ordinary single diagram on
 * its own canvas-sized frame, so the single-diagram code draws it unchanged
 * inside a translated group. Pure: no React, no DOM.
 */
import type { DiagramData, DiagramPanel, PanelContent, PanelLink, PanelLinkEnd, Point } from '../types';
import { allVertices, coincideTol, coincident, getVertex, sameRef, setVertexMut, type VertexRef } from './diagramEdit';
import { approxLabelWidth, canvasScale, type CanvasScale } from './diagramLayout';

/** Most panels one figure can have (three firms side by side). */
export const MAX_PANELS = 3;

/** Height reserved above the panels for their titles. */
export const PANEL_TITLE_BAND = 34;

/** In a row, each panel is this fraction of the single-diagram canvas width. */
const ROW_PANEL_WIDTH = 0.7;
/** In a column, each panel is this fraction of the single-diagram canvas height. */
const COLUMN_PANEL_HEIGHT = 0.62;

export const LINK_DEFAULTS = { color: '#6b7280', width: 1.25, dash: '6,4' } as const;

export const panelCount = (d: DiagramData) => 1 + (Array.isArray(d.panels) ? d.panels.length : 0);
export const isMultiPanel = (d: DiagramData) => panelCount(d) > 1;

/**
 * Panel i as a whole DiagramData, so the single-diagram editing and drawing
 * code can work on it. Panel 0 is the diagram itself. Missing arrays are
 * filled in, so a panel written by hand or by a model cannot crash a renderer.
 */
export function panelData(d: DiagramData, i: number): DiagramData {
    const p = i > 0 && Array.isArray(d.panels) ? d.panels[i - 1] : undefined;
    if (!p) return d;
    return {
        title: d.title,
        summary: d.summary,
        xAxis: p.xAxis ?? d.xAxis,
        yAxis: p.yAxis ?? d.yAxis,
        curves: p.curves ?? [],
        annotatedPoints: p.annotatedPoints ?? [],
        shadedRegions: p.shadedRegions ?? [],
        textLabels: p.textLabels ?? [],
        arrows: p.arrows ?? [],
        ...(p.showAxes !== undefined ? { showAxes: p.showAxes } : {}),
    };
}

/** The axes and elements of a diagram, without its figure-level fields. */
export function panelContent(d: PanelContent): PanelContent {
    return {
        xAxis: d.xAxis,
        yAxis: d.yAxis,
        curves: d.curves,
        annotatedPoints: d.annotatedPoints,
        shadedRegions: d.shadedRegions,
        textLabels: d.textLabels,
        arrows: d.arrows,
        showAxes: d.showAxes,
    };
}

/** The figure with panel i replaced by the axes and elements of `pd`. */
export function withPanel(d: DiagramData, i: number, pd: PanelContent): DiagramData {
    const content = panelContent(pd);
    if (content.showAxes === undefined) delete content.showAxes;
    if (i <= 0) {
        const out: DiagramData = { ...d, ...content };
        if (pd.showAxes === undefined) delete out.showAxes;
        return out;
    }
    return {
        ...d,
        panels: (d.panels ?? []).map((p, k) => {
            if (k !== i - 1) return p;
            const out: DiagramPanel = { ...p, ...content };
            if (pd.showAxes === undefined) delete out.showAxes;
            return out;
        }),
    };
}

export const panelTitleOf = (d: DiagramData, i: number) => (i <= 0 ? d.panelTitle : d.panels?.[i - 1]?.title) ?? '';

export function withPanelTitle(d: DiagramData, i: number, title: string): DiagramData {
    const t = title.trim() || undefined;
    if (i <= 0) {
        const out = { ...d, panelTitle: t };
        if (!t) delete out.panelTitle;
        return out;
    }
    return { ...d, panels: (d.panels ?? []).map((p, k) => (k === i - 1 ? { ...p, title: t } : p)) };
}

/** A new empty panel with the same axes as `like` (so a shared price lines up). */
export function newPanel(like: PanelContent): DiagramPanel {
    return {
        id: `panel-${Date.now()}`,
        title: '',
        xAxis: { ...like.xAxis },
        yAxis: { ...like.yAxis },
        curves: [],
        annotatedPoints: [],
        shadedRegions: [],
        textLabels: [],
        arrows: [],
    };
}

/** Adds a panel at the end (at most MAX_PANELS in all). */
export function addPanel(d: DiagramData): DiagramData {
    if (panelCount(d) >= MAX_PANELS) return d;
    const last = panelData(d, panelCount(d) - 1);
    return { ...d, panels: [...(d.panels ?? []), newPanel(last)] };
}

/**
 * Removes panel i. Removing the main panel promotes the next one into its
 * place. Links touching the removed panel go; later panel numbers shift down.
 * With one panel left the figure is a plain single diagram again.
 */
export function removePanel(d: DiagramData, i: number): DiagramData {
    const n = panelCount(d);
    if (n <= 1 || i < 0 || i >= n) return d;
    let out: DiagramData;
    if (i === 0) {
        const [first, ...rest] = d.panels!;
        out = { ...withPanel(d, 0, panelData(d, 1)), panels: rest, panelTitle: first.title || undefined };
        if (!out.panelTitle) delete out.panelTitle;
    } else {
        out = { ...d, panels: d.panels!.filter((_, k) => k !== i - 1) };
    }
    const shift = (e: PanelLinkEnd): PanelLinkEnd => (e.panel > i ? { ...e, panel: e.panel - 1 } : e);
    const links = linksWithEnds(d)
        .filter(l => l.from.panel !== i && l.to.panel !== i)
        .map(l => ({ ...l, from: shift(l.from), to: shift(l.to) }));
    out.panelLinks = links;
    if (!out.panels?.length) {
        delete out.panels;
        delete out.panelTitle;
        delete out.panelLayout;
        delete out.panelLinks;
    } else if (!links.length) {
        delete out.panelLinks;
    }
    return out;
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export interface PanelFrame { x: number; y: number; width: number; height: number }

export interface FigureLayout {
    /** Size of the whole figure. */
    width: number;
    height: number;
    /** Where each panel's canvas sits in the figure. */
    frames: PanelFrame[];
    column: boolean;
}

/**
 * Where each panel goes. One panel fills the canvas exactly as before. Side
 * by side, each panel is a narrower canvas of the full height; stacked, each
 * is a shorter canvas of the full width. A band above each panel holds its
 * title.
 */
export function figureLayout(d: DiagramData, width: number, height: number): FigureLayout {
    const n = panelCount(d);
    if (n <= 1) return { width, height, frames: [{ x: 0, y: 0, width, height }], column: false };
    const band = PANEL_TITLE_BAND;
    if (d.panelLayout === 'column') {
        const ph = Math.round(height * COLUMN_PANEL_HEIGHT);
        const frames = Array.from({ length: n }, (_, i) => ({ x: 0, y: band + i * (ph + band), width, height: ph }));
        return { width, height: n * (ph + band), frames, column: true };
    }
    const pw = Math.round(width * ROW_PANEL_WIDTH);
    const frames = Array.from({ length: n }, (_, i) => ({ x: i * pw, y: band, width: pw, height }));
    return { width: n * pw, height: height + band, frames, column: false };
}

/** The panel whose frame (or title band) contains a figure point, or -1. */
export function panelAt(layout: FigureLayout, p: Point): number {
    const band = layout.frames.length > 1 ? PANEL_TITLE_BAND : 0;
    return layout.frames.findIndex(f => p.x >= f.x && p.x <= f.x + f.width && p.y >= f.y - band && p.y <= f.y + f.height);
}

/** Panel i's canvas scale (panel-local pixels) plus where its frame sits. */
export function panelScale(d: DiagramData, layout: FigureLayout, i: number): CanvasScale & { frame: PanelFrame } {
    const frame = layout.frames[i] ?? layout.frames[0];
    return { ...canvasScale(panelData(d, i), frame.width, frame.height), frame };
}

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

/** Which coordinate the two ends of a link share: y side by side, x when stacked. */
export const sharedAxis = (d: DiagramData): 'x' | 'y' => (d.panelLayout === 'column' ? 'x' : 'y');

const validEnd = (d: DiagramData, e: PanelLinkEnd | undefined) =>
    !!e && Number.isInteger(e.panel) && e.panel >= 0 && e.panel < panelCount(d) && Number.isFinite(e.x) && Number.isFinite(e.y);

const hasEnds = (l: PanelLink | null | undefined): l is PanelLink =>
    !!l && typeof l === 'object' && !!l.from && typeof l.from === 'object' && !!l.to && typeof l.to === 'object';

/**
 * The links that have both ends as objects. Editing code reads `from.panel`
 * and `to.panel`; a malformed entry (from a model or a hand-edited backup) is
 * skipped rather than crashing the editor.
 */
function linksWithEnds(d: DiagramData): PanelLink[] {
    return Array.isArray(d.panelLinks) ? d.panelLinks.filter(hasEnds) : [];
}

/** Figure-pixel position of a link end. */
export function linkEndPx(d: DiagramData, layout: FigureLayout, e: PanelLinkEnd): Point {
    const s = panelScale(d, layout, e.panel);
    return { x: s.frame.x + s.mapX(e.x), y: s.frame.y + s.mapY(e.y) };
}

/**
 * The drawn segment of a link, in figure pixels, or null if it points at a
 * missing panel. A line arriving from the left at a panel's y axis stops
 * short of that axis's value label (P_e) instead of running through it.
 */
export function linkSegment(d: DiagramData, layout: FigureLayout, link: PanelLink): { a: Point; b: Point } | null {
    if (!validEnd(d, link?.from) || !validEnd(d, link?.to)) return null;
    let a = linkEndPx(d, layout, link.from);
    let b = linkEndPx(d, layout, link.to);
    const trim = (end: PanelLinkEnd, p: Point, other: Point): Point => {
        if (other.x >= p.x - 1) return p;
        const pd = panelData(d, end.panel);
        if (pd.showAxes === false) return p;
        const s = panelScale(d, layout, end.panel);
        if (Math.abs(s.mapX(end.x) - s.axisXpx) > 1.5) return p;
        const label = pd.annotatedPoints.find(q => q.yLabel && Math.abs(s.mapY(q.y) - s.mapY(end.y)) < 4);
        if (!label?.yLabel) return p;
        const w = approxLabelWidth(label.yLabel, label.fontSize || 14);
        return { x: p.x - 8 - w - 6, y: p.y };
    };
    const a2 = trim(link.from, a, b);
    const b2 = trim(link.to, b, a);
    a = a2; b = b2;
    return { a, b };
}

/**
 * Makes the shared coordinate of a link's other end match `end`. The value is
 * kept inside both panels' ranges on that axis (when they overlap), so an end
 * never lands outside its panel's frame when the two panels' axes differ.
 */
export function alignLink(d: DiagramData, link: PanelLink, moved: 'from' | 'to'): PanelLink {
    if (!hasEnds(link)) return link;
    const axis = sharedAxis(d);
    const src = link[moved];
    const otherKey = moved === 'from' ? 'to' : 'from';
    const other = link[otherKey];
    let v = src[axis];
    const range = (e: PanelLinkEnd) => {
        if (!validEnd(d, e)) return null;
        const a = axis === 'x' ? panelData(d, e.panel).xAxis : panelData(d, e.panel).yAxis;
        return Number.isFinite(a?.min) && Number.isFinite(a?.max) ? a : null;
    };
    const ra = range(src), rb = range(other);
    if (ra && rb && Number.isFinite(v)) {
        const lo = Math.max(ra.min, rb.min), hi = Math.min(ra.max, rb.max);
        if (lo <= hi) v = Math.max(lo, Math.min(hi, v));
    }
    return { ...link, [moved]: { ...src, [axis]: v }, [otherKey]: { ...other, [axis]: v } };
}

/**
 * After panel i changed from `before` to `after` (a drag, a nudge), link ends
 * that sat exactly on a vertex that moved follow it, and their other end keeps
 * the shared value: drag the firm's price line or the market equilibrium and
 * the P_e line comes along. Only when the element lists line up (a move, not
 * an add or delete).
 */
export function carryLinks(d: DiagramData, i: number, before: DiagramData, after: DiagramData): DiagramData {
    const links = d.panelLinks;
    if (!Array.isArray(links) || !links.length) return d;
    const vb = allVertices(before), va = allVertices(after);
    if (vb.length !== va.length) return d;
    const tol = coincideTol(before);
    const moves: { from: Point; to: Point }[] = [];
    for (let k = 0; k < vb.length; k++) {
        const p = vb[k].p, q = getVertex(after, vb[k].ref);
        if (!q || vb[k].ref.kind !== va[k].ref.kind) return d;
        if (!coincident(p, q, 1e-12)) moves.push({ from: p, to: q });
    }
    if (!moves.length) return d;
    let changed = false;
    const next = links.map(l => {
        if (!hasEnds(l)) return l;
        let out = l;
        for (const key of ['from', 'to'] as const) {
            const e = out[key];
            if (e.panel !== i) continue;
            const m = moves.find(mv => coincident(mv.from, e, tol));
            if (!m) continue;
            out = alignLink(d, { ...out, [key]: { ...e, x: m.to.x, y: m.to.y } }, key);
            changed = true;
        }
        return out;
    });
    return changed ? { ...d, panelLinks: next } : d;
}

/**
 * Vertices in a panel sitting exactly on a link end: with "move together"
 * they follow when the link is dragged (the firm's price line, a profit
 * rectangle's corner, a bare axis label). Marked points with a dot stay put:
 * an equilibrium belongs to the curves through it, not to the link.
 */
export function verticesAtLinkEnd(d: DiagramData, e: PanelLinkEnd): VertexRef[] {
    const pd = panelData(d, e.panel);
    const tol = coincideTol(pd);
    return allVertices(pd)
        .filter(v => coincident(v.p, e, tol))
        .filter(v => v.ref.kind !== 'annotation' || pd.annotatedPoints[v.ref.i]?.hideDot)
        .map(v => v.ref);
}

/**
 * Moves the given vertices of panel i to p. A line lying along the link
 * (level with it side by side, upright when stacked) moves as a whole, so the
 * firm's price line stays flat, and the shaded-region corners and marked
 * points lying on that line move with it: the far corner of a profit
 * rectangle and the firm's point at (q, P) stay on the price line.
 */
export function moveVerticesTo(d: DiagramData, i: number, refs: VertexRef[], p: Point): DiagramData {
    if (!refs.length) return d;
    const axis = sharedAxis(d);
    const pd = JSON.parse(JSON.stringify(panelContent(panelData(d, i)))) as DiagramData;
    const start = panelData(d, i);
    const tol = coincideTol(start);
    // Lines moved as a whole: the shared-axis value they sat at, and their
    // extent along the other axis.
    const movedLines: { k: 'x' | 'y'; at: number; lo: number; hi: number }[] = [];
    for (const ref of refs) {
        setVertexMut(pd, ref, p);
        if (ref.kind !== 'curve') continue;
        const c = pd.curves[ref.i];
        const orig = start.curves[ref.i]?.points ?? [];
        const along = (k: 'x' | 'y') => orig.length > 1 && orig.every(q => Math.abs(q[k] - orig[0][k]) < 1e-9);
        const record = (k: 'x' | 'y') => {
            if (!orig.length) return;
            const o = k === 'x' ? 'y' : 'x';
            const vals = orig.map(q => q[o]);
            movedLines.push({ k, at: orig[0][k], lo: Math.min(...vals), hi: Math.max(...vals) });
        };
        if (c?.type === 'vertical' || (axis === 'x' && along('x'))) { c.points = c.points.map(q => ({ ...q, x: p.x })); record('x'); }
        if (c?.type === 'horizontal' || (axis === 'y' && along('y'))) { c.points = c.points.map(q => ({ ...q, y: p.y })); record('y'); }
    }
    if (movedLines.length) {
        const glued = (ref: VertexRef) => refs.some(r => sameRef(r, ref));
        for (const v of allVertices(start)) {
            if (v.ref.kind !== 'region' && v.ref.kind !== 'annotation') continue;
            if (glued(v.ref)) continue;
            const line = movedLines.find(l => {
                const o = l.k === 'x' ? 'y' : 'x';
                return Math.abs(v.p[l.k] - l.at) <= tol && v.p[o] >= l.lo - tol && v.p[o] <= l.hi + tol;
            });
            if (line) setVertexMut(pd, v.ref, { ...v.p, [line.k]: p[line.k] });
        }
    }
    return withPanel(d, i, pd);
}

/**
 * A sensible first link between panels a and b: from a marked point with a
 * y-axis label in panel a (the market equilibrium) across to panel b's y axis;
 * otherwise across the middle. Stacked panels get a vertical line instead.
 */
export function defaultLink(d: DiagramData, a: number, b: number): PanelLink {
    const pa = panelData(d, a), pb = panelData(d, b);
    const id = `link-${Date.now()}`;
    if (sharedAxis(d) === 'x') {
        const mark = pa.annotatedPoints.find(p => p.xLabel) ?? pa.annotatedPoints[0];
        const x = mark ? mark.x : (pa.xAxis.min + pa.xAxis.max) / 2;
        const top = a < b;
        return {
            id,
            from: { panel: a, x, y: mark ? mark.y : (top ? pa.yAxis.min : pa.yAxis.max) },
            to: { panel: b, x, y: top ? pb.yAxis.max : pb.yAxis.min },
        };
    }
    const mark = pa.annotatedPoints.find(p => p.yLabel) ?? pa.annotatedPoints[0];
    const y = mark ? mark.y : (pa.yAxis.min + pa.yAxis.max) / 2;
    const rightward = a < b;
    const originX = (ax: { min: number; max: number }) => (ax.min < 0 && ax.max > 0 ? 0 : ax.min);
    return {
        id,
        from: { panel: a, x: mark ? mark.x : (rightward ? pa.xAxis.max : originX(pa.xAxis)), y },
        to: { panel: b, x: rightward ? originX(pb.xAxis) : pb.xAxis.max, y },
    };
}

/** Drops links whose ends point at panels that do not exist. */
export function validLinks(d: DiagramData): PanelLink[] {
    return (d.panelLinks ?? []).filter(l => validEnd(d, l?.from) && validEnd(d, l?.to));
}
