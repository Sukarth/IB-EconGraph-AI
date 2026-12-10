/**
 * Where things go on the diagram canvas: the data-to-pixel mapping, label
 * placement for curves, points and axis values, and the text layout of labels
 * with subscripts. Shared by the editor (DiagramRenderer) and the gallery
 * thumbnails (TemplateThumbnail), so a thumbnail is laid out exactly like the
 * editor would lay out the same diagram. Pure: no React, no DOM.
 */
import type { AnnotationPoint, Curve, DiagramData } from '../types';
import { curveLabelPlacement, type Pt } from './diagramGeometry';

/** Space around the plot area, in canvas pixels (axis titles and labels live here). */
export const CANVAS_PADDING = 60;

export type Anchor = 'start' | 'middle' | 'end';
export type Baseline = 'auto' | 'central' | 'hanging' | 'alphabetic';
export interface TextPlace { x: number; y: number; anchor: Anchor; baseline: Baseline }

// ---------------------------------------------------------------------------
// Scales
// ---------------------------------------------------------------------------

export interface CanvasScale {
    width: number;
    height: number;
    plot: { x0: number; y0: number; x1: number; y1: number };
    mapX: (x: number) => number;
    mapY: (y: number) => number;
    /** Where the axes cross, in data units: the bottom-left corner, or zero when a range spans it. */
    origin: { x: number; y: number };
    /** Screen x of the vertical (y) axis line. */
    axisXpx: number;
    /** Screen y of the horizontal (x) axis line. */
    axisYpx: number;
}

export function canvasScale(axes: Pick<DiagramData, 'xAxis' | 'yAxis'>, width: number, height: number, pad = CANVAS_PADDING): CanvasScale {
    const { xAxis, yAxis } = axes;
    const xRange = (xAxis.max - xAxis.min) || 1;
    const yRange = (yAxis.max - yAxis.min) || 1;
    const mapX = (x: number) => pad + (x - xAxis.min) / xRange * (width - 2 * pad);
    const mapY = (y: number) => (height - pad) - (y - yAxis.min) / yRange * (height - 2 * pad);
    // When a range spans zero (a Phillips curve, a J-curve, a current account
    // balance) the axis sits at zero instead of along the edge.
    const origin = {
        x: xAxis.min < 0 && xAxis.max > 0 ? 0 : xAxis.min,
        y: yAxis.min < 0 && yAxis.max > 0 ? 0 : yAxis.min,
    };
    return {
        width, height,
        plot: { x0: pad, y0: pad, x1: width - pad, y1: height - pad },
        mapX, mapY, origin,
        axisXpx: mapX(origin.x),
        axisYpx: mapY(origin.y),
    };
}

// ---------------------------------------------------------------------------
// Label text: subscripts, superscripts and line breaks
// ---------------------------------------------------------------------------

export type LabelToken = { type: 'text' | 'sub' | 'sup'; content: string };

/**
 * Split a label into text, subscript and superscript runs. `_x` / `^x` take a
 * run of letters and digits (Q_opt, AD_12), `_{...}` takes everything in the
 * braces, anything else after `_` / `^` takes one character (P^*).
 */
export function tokenizeLabel(text: string): LabelToken[] {
    const tokens: LabelToken[] = [];
    let i = 0;
    while (i < text.length) {
        const char = text[i];
        if (char === '_' || char === '^') {
            const type = char === '_' ? 'sub' : 'sup';
            const next = text[i + 1];
            if (next === '{') {
                const end = text.indexOf('}', i + 2);
                if (end !== -1) {
                    tokens.push({ type, content: text.substring(i + 2, end) });
                    i = end + 1;
                } else {
                    tokens.push({ type: 'text', content: char });
                    i++;
                }
            } else if (next) {
                let j = i + 1;
                if (/[A-Za-z0-9]/.test(next)) { while (j < text.length && /[A-Za-z0-9]/.test(text[j])) j++; }
                else j = i + 2;
                tokens.push({ type, content: text.substring(i + 1, j) });
                i = j;
            } else {
                tokens.push({ type: 'text', content: char });
                i++;
            }
        } else {
            let j = i;
            while (j < text.length && text[j] !== '_' && text[j] !== '^') j++;
            tokens.push({ type: 'text', content: text.substring(i, j) });
            i = j;
        }
    }
    return tokens;
}

export const LINE_HEIGHT = 1.2; // em
export const SCRIPT_SCALE = 0.7;

export interface LabelSpan { content: string; dy: string; script: boolean; newLine: boolean }

/**
 * The <tspan>s of a label. Baseline shifts are tracked in the base font's em,
 * so the text after a subscript returns exactly to the baseline (a
 * sub/superscript's own `dy` is measured in its smaller font). Multi-line
 * labels are positioned so the block sits on the given baseline: centred for
 * 'central', hanging below for 'hanging', above otherwise.
 */
export function labelSpans(text: unknown, dominantBaseline?: string): LabelSpan[] {
    if (typeof text !== 'string') return [];
    const lines = text.split('\n').map(tokenizeLabel);
    const n = lines.length;
    const firstOffset = n <= 1 ? 0
        : dominantBaseline === 'central' || dominantBaseline === 'middle' ? -(n - 1) * LINE_HEIGHT / 2
            : dominantBaseline === 'hanging' ? 0
                : -(n - 1) * LINE_HEIGHT;
    const out: LabelSpan[] = [];
    let shift = 0; // current baseline offset, base em, positive = down
    lines.forEach((tokens, li) => {
        // An empty line gets a no-break space so it keeps its height.
        const list: LabelToken[] = tokens.length ? tokens : [{ type: 'text', content: ' ' }];
        list.forEach((token, ti) => {
            const target = token.type === 'sub' ? 0.3 : token.type === 'sup' ? -0.6 : 0;
            let delta = target - shift;
            if (ti === 0) delta += li === 0 ? firstOffset : LINE_HEIGHT;
            const script = token.type !== 'text';
            const own = delta / (script ? SCRIPT_SCALE : 1);
            out.push({ content: token.content, dy: `${Math.round(own * 1000) / 1000}em`, script, newLine: ti === 0 && li > 0 });
            shift = target;
        });
    });
    return out;
}

/**
 * Rough rendered width of a label's longest line, in pixels (scripts count at
 * full width). Not a string (a diagram from an old backup or a model): 0, like
 * labelSpans drawing nothing for it.
 */
export const approxLabelWidth = (text: string, fontSize: number) =>
    typeof text === 'string' ? Math.max(...text.split('\n').map(l => l.replace(/[_^{}]/g, '').length)) * fontSize * 0.6 : 0;

// ---------------------------------------------------------------------------
// Placement
// ---------------------------------------------------------------------------

/** A point's own label, beside the dot. */
export function pointLabelPlacement(x: number, y: number, pos?: AnnotationPoint['labelPosition']): TextPlace {
    const gap = 10;
    switch (pos) {
        case 'top': return { x, y: y - gap, anchor: 'middle', baseline: 'alphabetic' };
        case 'bottom': return { x, y: y + gap, anchor: 'middle', baseline: 'hanging' };
        case 'left': return { x: x - gap, y, anchor: 'end', baseline: 'central' };
        case 'right': return { x: x + gap, y, anchor: 'start', baseline: 'central' };
        case 'top-left': return { x: x - gap, y: y - gap * 0.6, anchor: 'end', baseline: 'alphabetic' };
        case 'bottom-left': return { x: x - gap, y: y + gap * 0.6, anchor: 'end', baseline: 'hanging' };
        case 'bottom-right': return { x: x + gap, y: y + gap * 0.6, anchor: 'start', baseline: 'hanging' };
        case 'top-right': default: return { x: x + gap, y: y - gap * 0.6, anchor: 'start', baseline: 'alphabetic' };
    }
}

/** Area-weighted centroid of a polygon (the default spot for a region's label). */
export function polygonCentroid(pts: Pt[]): Pt {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        const cross = p.x * q.y - q.x * p.y;
        a += cross; cx += (p.x + q.x) * cross; cy += (p.y + q.y) * cross;
    }
    if (Math.abs(a) < 1e-9) {
        const n = pts.length || 1;
        return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
    }
    return { x: cx / (3 * a), y: cy / (3 * a) };
}

type CurvePlace = { x: number; y: number; anchor: Anchor; baseline: 'auto' | 'central' | 'hanging' };

/**
 * Curve label positions: past the curve's end, kept on the diagram, pushed
 * apart when two would overlap (curves ending at the same spot), then moved by
 * the curve's own labelOffset. `polys` are the curves sampled in screen space.
 */
export function layoutCurveLabels(
    curves: Curve[],
    polys: Pt[][],
    s: Pick<CanvasScale, 'plot' | 'axisXpx' | 'axisYpx' | 'width'>,
    showAxes: boolean,
): (CurvePlace | null)[] {
    const { plot, axisXpx, axisYpx, width } = s;
    const places: (CurvePlace | null)[] = curves.map((c, i) => {
        if (typeof c.label !== 'string' || !c.label || !polys[i]?.length) return null;
        const atStart = c.labelPosition === 'start';
        const raw = curveLabelPlacement(polys[i], atStart ? 'start' : 'end');
        const poly = polys[i];
        const end = atStart ? poly[0] : poly[poly.length - 1];
        // A curve that ends on an axis (a PPC meeting the x axis, D reaching
        // the y axis) would push its label onto the axis: put it just above
        // and to the right of the end instead.
        const onXAxis = showAxes && Math.abs(end.y - axisYpx) < 3 && raw.baseline === 'hanging';
        const onYAxis = showAxes && Math.abs(end.x - axisXpx) < 3 && raw.anchor === 'end';
        if (onXAxis || onYAxis) {
            return { x: end.x + 7, y: end.y - 7, anchor: 'start', baseline: 'auto' };
        }
        return {
            ...raw,
            x: Math.max(plot.x0 + 4, Math.min(plot.x1 + 4, raw.x)),
            y: Math.max(plot.y0 - 10, Math.min(plot.y1 - 4, raw.y)),
        };
    });
    const box = (p: CurvePlace, i: number) => {
        const c = curves[i];
        const fs = c.fontSize || 14;
        const w = approxLabelWidth(c.label, fs);
        const h = fs * 1.2 * c.label.split('\n').length;
        const x0 = p.anchor === 'start' ? p.x : p.anchor === 'end' ? p.x - w : p.x - w / 2;
        const y0 = p.baseline === 'hanging' ? p.y : p.baseline === 'central' ? p.y - h / 2 : p.y - h;
        return { x0, y0, x1: x0 + w, y1: y0 + h };
    };
    for (let pass = 0; pass < 4; pass++) {
        let moved = false;
        for (let a = 0; a < places.length; a++) {
            for (let b = a + 1; b < places.length; b++) {
                const pa = places[a], pb = places[b];
                if (!pa || !pb || curves[a].labelOffset || curves[b].labelOffset) continue;
                const A = box(pa, a), B = box(pb, b);
                const ox = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0);
                const oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
                if (ox <= 1 || oy <= 1) continue;
                // Push apart vertically, half each, the lower one down.
                const push = oy / 2 + 1;
                if ((A.y0 + A.y1) <= (B.y0 + B.y1)) { pa.y -= push; pb.y += push; }
                else { pa.y += push; pb.y -= push; }
                moved = true;
            }
        }
        if (!moved) break;
    }
    // Long labels ("S = MC = MPC") near the right edge slide back left so
    // they are not cut off by the edge of the picture.
    places.forEach((p, i) => {
        if (!p) return;
        const b = box(p, i);
        if (b.x1 > width - 6) p.x -= b.x1 - (width - 6);
        else if (b.x0 < 6) p.x += 6 - b.x0;
    });
    return places.map((p, i) => {
        const off = curves[i].labelOffset;
        return p && off ? { ...p, x: p.x + (off.x || 0), y: p.y + (off.y || 0) } : p;
    });
}

/**
 * Axis-foot labels (P_1 / P_2 on the y axis, Q_1 / Q_2 on the x axis): spread
 * apart along their axis when values are too close to read. The same label at
 * the same spot (two points at one price) is drawn once; the others are listed
 * in `hidden` as 'x-<i>' / 'y-<i>'.
 */
export function layoutAxisLabels(points: AnnotationPoint[], s: Pick<CanvasScale, 'mapX' | 'mapY'>) {
    const spread = (items: { i: number; at: number; size: number }[]) => {
        items.sort((a, b) => a.at - b.at);
        for (let pass = 0; pass < 8; pass++) {
            let moved = false;
            for (let k = 0; k + 1 < items.length; k++) {
                const a = items[k], b = items[k + 1];
                const need = (a.size + b.size) / 2 + 2;
                const gap = b.at - a.at;
                if (gap < need) {
                    const push = (need - gap) / 2;
                    a.at -= push; b.at += push; moved = true;
                }
            }
            if (!moved) break;
        }
        return new Map(items.map(it => [it.i, it.at]));
    };
    const hidden = new Set<string>();
    const unique = <T extends { i: number; at: number; text: string }>(items: T[], axis: string) => {
        const seen = new Set<string>();
        return items.filter(it => {
            const k = `${it.text}@${Math.round(it.at)}`;
            if (seen.has(k)) { hidden.add(`${axis}-${it.i}`); return false; }
            seen.add(k);
            return true;
        });
    };
    const ys = unique(points.flatMap((p, i) => typeof p.yLabel === 'string' && p.yLabel ? [{ i, at: s.mapY(p.y), text: p.yLabel, size: (p.fontSize || 14) * 1.05 }] : []), 'y');
    const xs = unique(points.flatMap((p, i) => typeof p.xLabel === 'string' && p.xLabel ? [{
        i, at: s.mapX(p.x), text: p.xLabel, size: p.xLabel.replace(/[_^{}]/g, '').length * (p.fontSize || 14) * 0.55 + 4,
    }] : []), 'x');
    return { y: spread(ys), x: spread(xs), hidden };
}
