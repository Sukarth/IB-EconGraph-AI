// Small geometry and builder helpers for the microeconomics templates.
// Every intersection, wedge and area is computed from the curves themselves,
// so equilibria sit exactly on the lines they belong to.
import type { AnnotationPoint, Arrow, Curve, DiagramData, DiagramPanel, PanelLink, Point, ShadedRegion, TextLabel } from '../../types';
import type { DiagramTemplate } from '../types';
import { panelContent } from '../../utils/panels';

/** Colours shared by all micro templates (Tailwind 500s). */
export const COL = {
  demand: '#ef4444',
  supply: '#3b82f6',
  social: '#8b5cf6',   // MSC / MSB
  mc: '#22c55e',
  atc: '#8b5cf6',
  avc: '#f59e0b',
  afc: '#06b6d4',
  mr: '#ec4899',
  lrac: '#14b8a6',
  total: '#0ea5e9',
  neutral: '#6b7280',
  policy: '#f97316',
};

/** Light fills for shaded areas. */
export const FILL = {
  cs: 'rgba(34, 197, 94, 0.25)',
  ps: 'rgba(59, 130, 246, 0.25)',
  loss: 'rgba(239, 68, 68, 0.3)',
  tax: 'rgba(245, 158, 11, 0.3)',
  spend: 'rgba(168, 85, 247, 0.25)',
  profit: 'rgba(34, 197, 94, 0.3)',
  neutral: 'rgba(107, 114, 128, 0.2)',
  revenue: 'rgba(14, 165, 233, 0.25)',
};

export type Line = [Point, Point];

const r = (n: number) => Math.round(n * 100) / 100;

export const P = (x: number, y: number): Point => ({ x: r(x), y: r(y) });

/** y on the (extended) straight line at x. */
export const yAt = (l: Line, x: number) => l[0].y + ((l[1].y - l[0].y) * (x - l[0].x)) / (l[1].x - l[0].x);
/** x on the (extended) straight line at y. */
export const xAt = (l: Line, y: number) => l[0].x + ((l[1].x - l[0].x) * (y - l[0].y)) / (l[1].y - l[0].y);
export const onX = (l: Line, x: number) => P(x, yAt(l, x));
export const onY = (l: Line, y: number) => P(xAt(l, y), y);

/** Intersection of two (extended) straight lines. */
export function meet(a: Line, b: Line): Point {
  const [p1, p2] = a;
  const [p3, p4] = b;
  const d = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / d;
  return P(p1.x + t * (p2.x - p1.x), p1.y + t * (p2.y - p1.y));
}

/** The line moved by (dx, dy). */
export const moved = (l: Line, dx: number, dy = 0): Line => [P(l[0].x + dx, l[0].y + dy), P(l[1].x + dx, l[1].y + dy)];

/** Straight line from x0 to x1 with the given intercept-free form y = a + b x. */
export const lineAB = (a: number, b: number, x0: number, x1: number): Line => [P(x0, a + b * x0), P(x1, a + b * x1)];

/** Clip a line to the part between y = y0 and y = y1 (both ends land on those prices). */
export const clipY = (l: Line, y0: number, y1: number): Line => [onY(l, y0), onY(l, y1)];
/** Clip a line to the part between x = x0 and x = x1. */
export const clipX = (l: Line, x0: number, x1: number): Line => [onX(l, x0), onX(l, x1)];

type CurveOpts = Partial<Omit<Curve, 'id' | 'label' | 'color' | 'points'>>;

export const line = (id: string, label: string, color: string, l: Line, o: CurveOpts = {}): Curve => ({
  id, label, color, type: 'linear', width: 2, points: [P(l[0].x, l[0].y), P(l[1].x, l[1].y)], ...o,
});

export const poly = (id: string, label: string, color: string, pts: Point[], o: CurveOpts = {}): Curve => ({
  id, label, color, type: 'linear', width: 2, points: pts.map(p => P(p.x, p.y)), ...o,
});

export const spline = (id: string, label: string, color: string, pts: Point[], o: CurveOpts = {}): Curve => ({
  id, label, color, type: 'spline', width: 2, points: pts.map(p => P(p.x, p.y)), ...o,
});

export const vert = (id: string, label: string, color: string, x: number, y0: number, y1: number, o: CurveOpts = {}): Curve => ({
  id, label, color, type: 'vertical', width: 2, points: [P(x, y0), P(x, y1)], ...o,
});

export const horiz = (id: string, label: string, color: string, y: number, x0: number, x1: number, o: CurveOpts = {}): Curve => ({
  id, label, color, type: 'horizontal', width: 2, points: [P(x0, y), P(x1, y)], ...o,
});

/** Sample y = f(x) at the given x values. */
export const sample = (f: (x: number) => number, xs: number[]): Point[] => xs.map(x => P(x, f(x)));

/**
 * Sample y = f(x) at n evenly spaced x values from x0 to x1, plus any extra x values
 * (turning points, intersections) so that those points lie exactly on the drawn spline.
 */
export function sampleFn(f: (x: number) => number, x0: number, x1: number, extra: number[] = [], n = 7): Point[] {
  const xs = Array.from({ length: n }, (_, i) => x0 + ((x1 - x0) * i) / (n - 1));
  for (const e of extra) if (e > x0 && e < x1) xs.push(e);
  xs.sort((p, q) => p - q);
  // Drop evenly spaced samples that sit too close to an extra point, so the spline has no tiny wiggles.
  const keep = xs.filter((x, i) => extra.includes(x) || !xs.some((y, j) => j !== i && extra.includes(y) && Math.abs(y - x) < (x1 - x0) / (n * 2.5)));
  // An extra x can repeat a grid value or another extra (LRAC's minimum at
  // the grid's midpoint, an intersection passed twice), or round to the same
  // 2 dp. Stacked vertices draw fine but leave hidden handles behind: drag
  // the visible one and the curve kinks back to the copy left in place.
  const pts: Point[] = [];
  for (const x of keep) {
    const p = P(x, f(x));
    if (!pts.some(q => q.x === p.x)) pts.push(p);
  }
  return pts;
}

/** x in [lo, hi] minimising f (f unimodal there). */
export function argMin(f: (x: number) => number, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  for (let i = 0; i < 100; i++) {
    const m1 = a + (b - a) / 3;
    const m2 = b - (b - a) / 3;
    if (f(m1) < f(m2)) b = m2; else a = m1;
  }
  return (a + b) / 2;
}

type Pos = NonNullable<AnnotationPoint['labelPosition']>;

/**
 * A marked point. `xl`/`yl` are the labels at the feet of its dotted drop lines.
 * With only `xl` (or only `yl`) just that drop line is drawn; a point lying on an
 * axis is drawn as a bare axis label with no dot (e.g. an intercept value).
 */
export function dot(p: Point, label: string, o: { xl?: string; yl?: string; pos?: Pos; lines?: boolean } = {}): AnnotationPoint {
  const pt: AnnotationPoint = {
    x: r(p.x), y: r(p.y), label,
    labelPosition: o.pos ?? 'top-right',
    showDottedLines: o.lines ?? Boolean(o.xl || o.yl),
  };
  if (o.xl) pt.xLabel = o.xl;
  if (o.yl) pt.yLabel = o.yl;
  if (o.lines === undefined && o.xl && !o.yl) pt.dropLines = 'x';
  if (o.lines === undefined && o.yl && !o.xl) pt.dropLines = 'y';
  if ((pt.x === 0 || pt.y === 0) && !label) pt.hideDot = true;
  return pt;
}

/** A shaded polygon. `at` places its label (default: the polygon's centroid). */
export const area = (id: string, label: string, color: string, pts: Point[], at?: Point): ShadedRegion => ({
  id, label, color, points: pts.map(p => P(p.x, p.y)), ...(at ? { labelPoint: P(at.x, at.y) } : {}),
});

export const txt = (id: string, x: number, y: number, text: string, o: Partial<Omit<TextLabel, 'id' | 'x' | 'y' | 'text'>> = {}): TextLabel => ({
  id, x: r(x), y: r(y), text, fontSize: 12, color: '#374151', ...o,
});

export const arw = (id: string, from: Point, to: Point, o: Partial<Omit<Arrow, 'id' | 'from' | 'to'>> = {}): Arrow => ({
  id, from: P(from.x, from.y), to: P(to.x, to.y), ...o,
});

/**
 * Curly brace spanning from-to (a shortage, surplus or other gap). Its point and
 * label face `side` of the from-to direction: 'left' of a rightward brace is above it.
 */
export const brace = (id: string, from: Point, to: Point, label: string, side: 'left' | 'right' = 'left'): Arrow =>
  arw(id, from, to, { style: 'brace', label, labelSide: side });

/** Horizontal shift arrow between two lines at height y, stopping `gap` short of each. */
export function hShift(id: string, from: Line, to: Line, y: number, gap = 2.5): Arrow {
  const x0 = xAt(from, y);
  const x1 = xAt(to, y);
  const s = Math.sign(x1 - x0);
  return arw(id, P(x0 + s * gap, y), P(x1 - s * gap, y));
}

/** Arrow along a line from x0 to x1, offset sideways so it sits beside the line rather than on it. */
export function along(id: string, l: Line, x0: number, x1: number, off = 3): Arrow {
  const dx = l[1].x - l[0].x;
  const dy = l[1].y - l[0].y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const a = onX(l, x0);
  const b = onX(l, x1);
  return arw(id, P(a.x + nx * off, a.y + ny * off), P(b.x + nx * off, b.y + ny * off));
}

/**
 * Double-headed vertical arrow spanning the gap between two lines at x (a per-unit
 * tax or subsidy wedge), or a curly brace when `brace` is set (external cost or benefit).
 */
export function vTax(a: Line, b: Line, x: number, label = 'tax', id = 'wedge', brace = false): Arrow {
  const top = Math.max(yAt(a, x), yAt(b, x));
  const bottom = Math.min(yAt(a, x), yAt(b, x));
  return brace
    ? arw(id, P(x, top), P(x, bottom), { style: 'brace', label, labelSide: 'left' })
    : arw(id, P(x, yAt(a, x)), P(x, yAt(b, x)), { heads: 'both', label });
}

export const PQ = { x: 'Quantity (Q)', y: 'Price (P)' };

type DiagramInput = Partial<DiagramData> & Pick<DiagramData, 'title' | 'summary'> & { xLabel?: string; yLabel?: string };

export function diagram(d: DiagramInput): DiagramData {
  const { xLabel, yLabel, ...rest } = d;
  return {
    caption: `Figure 1: ${d.title}`,
    xAxis: { label: xLabel ?? PQ.x, min: 0, max: 100 },
    yAxis: { label: yLabel ?? PQ.y, min: 0, max: 100 },
    curves: [],
    annotatedPoints: [],
    shadedRegions: [],
    textLabels: [],
    arrows: [],
    ...rest,
  };
}

export const micro = (t: Omit<DiagramTemplate, 'unit'>): DiagramTemplate => ({ unit: 'micro', ...t });

/** A dashed panel link from a point in one panel to a point in another (panel 0 = the main diagram). */
export const link = (id: string, from: [number, Point], to: [number, Point]): PanelLink => ({
  id,
  from: { panel: from[0], x: r(from[1].x), y: r(from[1].y) },
  to: { panel: to[0], x: r(to[1].x), y: r(to[1].y) },
});

/**
 * A multi-panel figure: `panels[0]` becomes the main (left or top) diagram,
 * the rest its side panels, each with its heading.
 */
export function figure(f: {
  title: string;
  summary: string;
  panels: { title: string; data: DiagramData }[];
  links?: PanelLink[];
  layout?: 'row' | 'column';
}): DiagramData {
  const [main, ...rest] = f.panels;
  const content = (d: DiagramData) => {
    const c = panelContent(d);
    if (c.showAxes === undefined) delete c.showAxes;
    return c;
  };
  return {
    ...content(main.data),
    title: f.title,
    summary: f.summary,
    caption: `Figure 1: ${f.title}`,
    panelTitle: main.title,
    panels: rest.map((p, i): DiagramPanel => ({ id: `panel-${i + 1}`, title: p.title, ...content(p.data) })),
    ...(f.layout === 'column' ? { panelLayout: 'column' as const } : {}),
    ...(f.links?.length ? { panelLinks: f.links } : {}),
  };
}
