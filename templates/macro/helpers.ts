/**
 * Geometry and builder helpers for the macroeconomics templates.
 *
 * Every equilibrium point is computed, not eyeballed: straight curves are
 * described as lines (y = m x + c) and points are their exact intersections.
 * Smooth curves ('spline') pass through all their points, so any point that a
 * template marks on one (an equilibrium on the Keynesian AS, a point on a
 * Phillips curve) is one of the spline's own points.
 */
import type { AnnotationPoint, Arrow, Curve, DiagramData, Point, ShadedRegion, TextLabel } from '../../types';
import type { DiagramTemplate } from '../types';
import { splineSegments } from '../../utils/diagramGeometry';

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------

export const COLOR = {
    ad: '#ef4444',      // aggregate demand, demand curves
    sras: '#3b82f6',    // SRAS, supply curves, Keynesian AS
    lras: '#475569',    // LRAS, LRPC, trend lines, line of equality
    pc: '#8b5cf6',      // short-run Phillips curves, Lorenz curves
    gdp: '#0ea5e9',     // actual real GDP over time
    alt: '#10b981',     // a second Lorenz curve, stabilised GDP
    floor: '#f59e0b',   // minimum wage
    guide: '#9ca3af',   // dashed guide lines (same as the renderer's dotted lines)
    text: '#374151',
} as const;

// ---------------------------------------------------------------------------
// Numbers and straight lines
// ---------------------------------------------------------------------------

export const r = (n: number) => Math.round(n * 100) / 100;
export const pt = (x: number, y: number): Point => ({ x: r(x), y: r(y) });

/** A straight line y = m x + c (never vertical; vertical curves are plain x values). */
export interface Line { m: number; c: number }

export const through = (p: Point, m: number): Line => ({ m, c: p.y - m * p.x });
/** The same line moved horizontally by dx (a shift of a curve to the right or left). */
export const shifted = (l: Line, dx: number): Line => ({ m: l.m, c: l.c - l.m * dx });
export const yOf = (l: Line, x: number) => l.m * x + l.c;
export const xOf = (l: Line, y: number) => (y - l.c) / l.m;
/** Exact intersection of two lines, or of a line with a vertical x = number. */
export function meet(a: Line | number, b: Line | number): Point {
    if (typeof a === 'number' && typeof b === 'number') throw new Error('two vertical lines never meet');
    if (typeof a === 'number') return pt(a, yOf(b as Line, a));
    if (typeof b === 'number') return pt(b, yOf(a, b));
    const x = (b.c - a.c) / (a.m - b.m);
    return pt(x, yOf(a, x));
}

// ---------------------------------------------------------------------------
// Curves
// ---------------------------------------------------------------------------

/** A straight curve drawn from height y1 to height y2 along line l. */
export function lineCurve(id: string, label: string, color: string, l: Line, y1: number, y2: number, extra: Partial<Curve> = {}): Curve {
    return { id, label, color, type: 'linear', width: 2, points: [pt(xOf(l, y1), y1), pt(xOf(l, y2), y2)], ...extra };
}

/** A straight curve drawn from x1 to x2 along line l. */
export function lineCurveX(id: string, label: string, color: string, l: Line, x1: number, x2: number, extra: Partial<Curve> = {}): Curve {
    return { id, label, color, type: 'linear', width: 2, points: [pt(x1, yOf(l, x1)), pt(x2, yOf(l, x2))], ...extra };
}

export function vertical(id: string, label: string, color: string, x: number, y1 = 0, y2 = 92, extra: Partial<Curve> = {}): Curve {
    return { id, label, color, type: 'vertical', width: 2, points: [pt(x, y1), pt(x, y2)], ...extra };
}

export function horizontal(id: string, label: string, color: string, y: number, x1: number, x2: number, extra: Partial<Curve> = {}): Curve {
    return { id, label, color, type: 'horizontal', width: 2, points: [pt(x1, y), pt(x2, y)], ...extra };
}

export function spline(id: string, label: string, color: string, points: Point[], extra: Partial<Curve> = {}): Curve {
    return { id, label, color, type: 'spline', width: 2, points: points.map(p => pt(p.x, p.y)), ...extra };
}

export function segment(id: string, label: string, color: string, a: Point, b: Point, extra: Partial<Curve> = {}): Curve {
    return { id, label, color, type: 'linear', width: 2, points: [pt(a.x, a.y), pt(b.x, b.y)], ...extra };
}

/** Dashed guide from a point straight down to the x axis (when only that drop line is wanted). */
export const dropX = (id: string, x: number, yTop: number): Curve =>
    ({ id, label: '', color: COLOR.guide, type: 'linear', width: 1, strokeDasharray: '4,4', points: [pt(x, yTop), pt(x, 0)] });

/** Dashed guide from the y axis across to a point (when only that drop line is wanted). */
export const dropY = (id: string, y: number, xRight: number): Curve =>
    ({ id, label: '', color: COLOR.guide, type: 'linear', width: 1, strokeDasharray: '4,4', points: [pt(0, y), pt(xRight, y)] });

// ---------------------------------------------------------------------------
// Points and labels
// ---------------------------------------------------------------------------

interface PointOpts {
    x?: string;            // label on the x axis at the foot of the dotted line
    y?: string;            // label on the y axis
    label?: string;        // label beside the point
    pos?: AnnotationPoint['labelPosition'];
    dotted?: boolean;      // default true
}

export function point(p: Point, o: PointOpts = {}): AnnotationPoint {
    const a: AnnotationPoint = {
        x: r(p.x),
        y: r(p.y),
        label: o.label ?? '',
        labelPosition: o.pos ?? 'top-right',
        showDottedLines: o.dotted ?? true,
    };
    if (o.x) a.xLabel = o.x;
    if (o.y) a.yLabel = o.y;
    return a;
}

export function text(id: string, x: number, y: number, t: string, extra: Partial<TextLabel> = {}): TextLabel {
    return { id, x: r(x), y: r(y), text: t, fontSize: 13, color: COLOR.text, ...extra };
}

/**
 * A value on the x axis with no point above it (e.g. Y_f under a vertical
 * LRAS). Sits where the renderer draws a point's xLabel.
 */
export const xTick = (id: string, x: number, t: string): TextLabel =>
    ({ id, x: r(x), y: -4.6, text: t, fontSize: 14, color: '#111827' });

/** A value on the y axis with no point beside it. */
export const yTick = (id: string, y: number, t: string): TextLabel =>
    ({ id, x: -1.2 - t.replace(/[_{}]/g, '').length * 0.75, y: r(y - 1.1), text: t, fontSize: 14, color: '#111827' });

// ---------------------------------------------------------------------------
// Arrows
// ---------------------------------------------------------------------------

export function arrow(id: string, from: Point, to: Point, extra: Partial<Arrow> = {}): Arrow {
    return { id, from: pt(from.x, from.y), to: pt(to.x, to.y), ...extra };
}

const xOn = (c: Line | number, y: number) => (typeof c === 'number' ? c : xOf(c, y));

/**
 * Horizontal shift arrow at height y, from one curve to the other, stopping
 * `gap` units short of each so it doesn't touch them.
 */
export function shiftArrow(id: string, from: Line | number, to: Line | number, y: number, gap = 1.8, extra: Partial<Arrow> = {}): Arrow {
    const x1 = xOn(from, y);
    const x2 = xOn(to, y);
    const dir = Math.sign(x2 - x1);
    return arrow(id, pt(x1 + dir * gap, y), pt(x2 - dir * gap, y), extra);
}

/** A double-headed arrow marking a distance (an output gap, a section of a curve). */
export const span = (id: string, a: Point, b: Point, label?: string): Arrow =>
    arrow(id, a, b, { heads: 'both', width: 1.2, color: COLOR.text, ...(label ? { label } : {}) });

// ---------------------------------------------------------------------------
// AD-AS building blocks
// ---------------------------------------------------------------------------

/**
 * Slope of AD (negative) and SRAS (positive) in data units. On the 800 x 550
 * editor canvas a data slope of 1.5 draws at about 45 degrees.
 */
export const SLOPE = 1.5;
export const adLine = (p: Point, m = -SLOPE) => through(p, m);
export const srasLine = (p: Point, m = SLOPE) => through(p, m);

/** AD drawn from top-left (y = 86) to bottom-right (y = 14); its label sits at the bottom. */
export const adCurve = (id: string, label: string, l: Line, y1 = 86, y2 = 14) => lineCurve(id, label, COLOR.ad, l, y1, y2);
/** SRAS drawn from bottom-left to top-right; its label sits at the top. */
export const srasCurve = (id: string, label: string, l: Line, y1 = 14, y2 = 86, extra: Partial<Curve> = {}) => lineCurve(id, label, COLOR.sras, l, y1, y2, extra);
export const lrasCurve = (id: string, label: string, x: number) => vertical(id, label, COLOR.lras, x, 0, 92);

/** Steeper AD used with the Keynesian AS (as in the textbook figures). */
export const KAD_SLOPE = -2;
export const kadLine = (p: Point) => through(p, KAD_SLOPE);
/** Keynesian-model AD around an anchor height `py` (the equilibrium on it). */
export const kadCurve = (id: string, label: string, l: Line, py: number, below = 24) => lineCurve(id, label, COLOR.ad, l, py + 28, Math.max(py - below, 5));

// ---------------------------------------------------------------------------
// Keynesian AS: horizontal, then curving upward, then vertical
// ---------------------------------------------------------------------------

export interface Kas {
    y0: number;     // height of the horizontal section
    knee: number;   // x where the horizontal section ends
    xmax: number;   // x of the vertical section
    yv: number;     // y where the vertical section begins
    top: number;    // top of the vertical section
    start?: number; // x where the curve starts (default 0, on the y axis)
}

/** The default Keynesian AS used across the templates. */
export const KAS: Kas = { y0: 30, knee: 55, xmax: 75, yv: 55, top: 92 };

/** Angles (degrees) of the knots on the curved section; equilibria sit on these. */
export const KAS_LOW = 20;
export const KAS_FE = 45;    // full employment output Y_f lies here
export const KAS_HIGH = 70;  // an equilibrium beyond Y_f (inflationary gap)

/**
 * A point on the curved section: a quarter ellipse from (knee, y0) at 0 degrees
 * to (xmax, yv) at 90 degrees.
 */
export function kasAt(k: Kas, deg: number): Point {
    const t = (deg * Math.PI) / 180;
    return pt(k.knee + (k.xmax - k.knee) * Math.sin(t), k.yv - (k.yv - k.y0) * Math.cos(t));
}

export const kasMove = (k: Kas, dx: number): Kas => ({ ...k, knee: k.knee + dx, xmax: k.xmax + dx });

export function kasCurve(id: string, label: string, k: Kas = KAS, extra: Partial<Curve> = {}): Curve {
    return spline(id, label, COLOR.sras, [
        pt(k.start ?? 0, k.y0),
        pt(k.knee, k.y0),
        kasAt(k, KAS_LOW),
        kasAt(k, KAS_FE),
        kasAt(k, KAS_HIGH),
        pt(k.xmax, k.yv),
        pt(k.xmax, k.top),
    ], extra);
}

// ---------------------------------------------------------------------------
// Sampling a spline in data space (for shaded areas bounded by a curve)
// ---------------------------------------------------------------------------

// The editor canvas: 800 x 550 with 60px padding. Splines are built in screen
// space, so sample there and map back; at other canvas sizes the fill edge
// stays within a pixel or so of the line.
const CW = 800, CH = 550, PAD = 60;

export function sampleSpline(points: Point[], perSegment = 12, xr: [number, number] = [0, 100], yr: [number, number] = [0, 100]): Point[] {
    const sx = (x: number) => PAD + ((x - xr[0]) / (xr[1] - xr[0])) * (CW - 2 * PAD);
    const sy = (y: number) => CH - PAD - ((y - yr[0]) / (yr[1] - yr[0])) * (CH - 2 * PAD);
    const dx = (X: number) => xr[0] + ((X - PAD) / (CW - 2 * PAD)) * (xr[1] - xr[0]);
    const dy = (Y: number) => yr[0] + ((CH - PAD - Y) / (CH - 2 * PAD)) * (yr[1] - yr[0]);
    const segs = splineSegments(points.map(p => ({ x: sx(p.x), y: sy(p.y) })));
    const out: Point[] = [pt(points[0].x, points[0].y)];
    for (const s of segs) {
        for (let k = 1; k <= perSegment; k++) {
            const t = k / perSegment, u = 1 - t;
            const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
            out.push(pt(
                dx(a * s.p0.x + b * s.c1.x + c * s.c2.x + d * s.p1.x),
                dy(a * s.p0.y + b * s.c1.y + c * s.c2.y + d * s.p1.y),
            ));
        }
    }
    return out;
}

export const region = (id: string, label: string, color: string, points: Point[]): ShadedRegion =>
    ({ id, label, color, points: points.map(p => pt(p.x, p.y)) });

// ---------------------------------------------------------------------------
// Axes and the template builder
// ---------------------------------------------------------------------------

type Axes = Pick<DiagramData, 'xAxis' | 'yAxis'>;
const axes = (x: string, y: string, max = 100): Axes => ({ xAxis: { label: x, min: 0, max }, yAxis: { label: y, min: 0, max } });

export const AXES = {
    adas: axes('Real GDP', 'Average price level'),
    cycle: axes('Time (years)', 'Real GDP'),
    labour: axes('Quantity of labour', 'Wage rate'),
    product: axes('Quantity (Q)', 'Price (P)'),
    phillips: axes('Unemployment rate', 'Inflation rate'),
    money: axes('Quantity of money', 'Interest rate'),
    // Room above and right of 100% so the box around the Lorenz diagram shows.
    // (The y label is centred over the axis, so longer text gets clipped at the left edge.)
    lorenz: axes('Cumulative % of population', 'Cum. % of income', 106),
};

interface Meta {
    id: string;
    name: string;
    description: string;
    topic: string;
    hl?: boolean;
    keywords?: string[];
}

interface Body {
    axes: Axes;
    curves: Curve[];
    points?: AnnotationPoint[];
    regions?: ShadedRegion[];
    labels?: TextLabel[];
    arrows?: Arrow[];
}

export function tpl(m: Meta, b: Body): DiagramTemplate {
    const t: DiagramTemplate = {
        id: m.id,
        name: m.name,
        description: m.description,
        unit: 'macro',
        topic: m.topic,
        data: {
            title: m.name,
            summary: m.description,
            caption: `Figure 1: ${m.name}`,
            xAxis: { ...b.axes.xAxis },
            yAxis: { ...b.axes.yAxis },
            curves: b.curves,
            annotatedPoints: b.points ?? [],
            shadedRegions: b.regions ?? [],
            textLabels: b.labels ?? [],
            arrows: b.arrows ?? [],
        },
    };
    if (m.hl) t.hl = true;
    if (m.keywords) t.keywords = m.keywords;
    return t;
}
