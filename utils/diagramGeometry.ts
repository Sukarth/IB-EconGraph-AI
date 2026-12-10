/**
 * Pure geometry for diagram rendering and editing. Everything here works in
 * screen (SVG user unit) space: callers map data coordinates to pixels first,
 * so smoothing, arrow bends and hit tolerances look the same whatever the axis
 * ranges are. No React, no DOM.
 */
import type { Arrow, Curve, Point } from '../types';

export type Pt = { x: number; y: number };

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Drop consecutive duplicates, which would make a zero-length spline segment. */
function dedupe(pts: Pt[]): Pt[] {
    const out: Pt[] = [];
    for (const p of pts) {
        if (!out.length || dist(out[out.length - 1], p) > 1e-6) out.push(p);
    }
    return out;
}

/**
 * Monotone cubic Hermite tangents (Fritsch-Carlson, as in d3's curveMonotoneX)
 * for one coordinate `v` over the parameter `t`. Between two neighbouring
 * points the interpolant never leaves the range of their values, so it never
 * overshoots, and a local extremum or a flat run gets a zero tangent.
 */
function monotoneTangents(t: number[], v: number[]): number[] {
    const n = v.length;
    const m = new Array<number>(n).fill(0);
    if (n < 2) return m;
    const h: number[] = [];
    const s: number[] = [];
    for (let i = 0; i < n - 1; i++) {
        h[i] = t[i + 1] - t[i];
        s[i] = h[i] ? (v[i + 1] - v[i]) / h[i] : 0;
    }
    if (n === 2) {
        m[0] = m[1] = s[0];
        return m;
    }
    for (let i = 1; i < n - 1; i++) {
        const s0 = s[i - 1];
        const s1 = s[i];
        if (s0 * s1 <= 0) {
            m[i] = 0;
            continue;
        }
        const p = (s0 * h[i] + s1 * h[i - 1]) / (h[i - 1] + h[i]);
        m[i] = (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p));
    }
    m[0] = (3 * s[0] - m[1]) / 2;
    m[n - 1] = (3 * s[n - 2] - m[n - 2]) / 2;
    // Keep the end tangents monotone too.
    if (Math.sign(m[0]) !== Math.sign(s[0])) m[0] = 0;
    if (Math.sign(m[n - 1]) !== Math.sign(s[n - 2])) m[n - 1] = 0;
    return m;
}

export type CubicSeg = { p0: Pt; c1: Pt; c2: Pt; p1: Pt };

/**
 * A smooth curve through every point, as cubic Bezier segments. Each axis is
 * interpolated separately against chord length with monotone tangents, so:
 * - no overshoot: a U-shaped cost curve bottoms out exactly at its lowest
 *   point, a PPC never bulges past its end points;
 * - flat runs stay flat and vertical runs stay vertical (Keynesian AS).
 */
export function splineSegments(input: Pt[]): CubicSeg[] {
    const pts = dedupe(input);
    if (pts.length < 2) return [];
    const t: number[] = [0];
    for (let i = 1; i < pts.length; i++) t[i] = t[i - 1] + dist(pts[i - 1], pts[i]);
    const mx = monotoneTangents(t, pts.map(p => p.x));
    const my = monotoneTangents(t, pts.map(p => p.y));
    const segs: CubicSeg[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
        const h = t[i + 1] - t[i];
        segs.push({
            p0: pts[i],
            c1: { x: pts[i].x + (h * mx[i]) / 3, y: pts[i].y + (h * my[i]) / 3 },
            c2: { x: pts[i + 1].x - (h * mx[i + 1]) / 3, y: pts[i + 1].y - (h * my[i + 1]) / 3 },
            p1: pts[i + 1],
        });
    }
    return segs;
}

const cubicAt = (s: CubicSeg, t: number): Pt => {
    const u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return {
        x: a * s.p0.x + b * s.c1.x + c * s.c2.x + d * s.p1.x,
        y: a * s.p0.y + b * s.c1.y + c * s.c2.y + d * s.p1.y,
    };
};

const quadAt = (p0: Pt, c: Pt, p1: Pt, t: number): Pt => {
    const u = 1 - t;
    return {
        x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
        y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
    };
};

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();
const xy = (p: Pt) => `${fmt(p.x)},${fmt(p.y)}`;

/** SVG path for a curve whose points are already in screen space. */
export function curvePathD(type: Curve['type'], pts: Pt[]): string {
    if (pts.length < 2) return '';
    if (type === 'spline' && pts.length >= 3) {
        const segs = splineSegments(pts);
        if (!segs.length) return '';
        return `M ${xy(segs[0].p0)}` + segs.map(s => ` C ${xy(s.c1)} ${xy(s.c2)} ${xy(s.p1)}`).join('');
    }
    if (type === 'bezier' && pts.length === 3) return `M ${xy(pts[0])} Q ${xy(pts[1])} ${xy(pts[2])}`;
    if (type === 'bezier' && pts.length === 4) return `M ${xy(pts[0])} C ${xy(pts[1])} ${xy(pts[2])} ${xy(pts[3])}`;
    return `M ${xy(pts[0])}` + pts.slice(1).map(p => ` L ${xy(p)}`).join('');
}

/**
 * The curve as a dense polyline in screen space (for hit testing,
 * intersections, label placement and curve-following fills). Straight types
 * return their own vertices, so their intersections are exact.
 *
 * A spline gives exactly `perSegment` samples per segment of `pts`, so sample
 * index k lies between pts[floor(k / perSegment)] and the point after it. A
 * repeated point (a zero-length segment, which the spline itself skips) gets
 * its run of samples too, all at that point, so the mapping holds even then.
 */
export function sampleCurvePts(type: Curve['type'], pts: Pt[], perSegment = 24): Pt[] {
    if (pts.length < 2) return pts.slice();
    if (type === 'spline' && pts.length >= 3) {
        const segs = splineSegments(pts);
        // Every point at one spot: nothing to draw, a single point to hit.
        if (!segs.length) return [pts[0]];
        const out: Pt[] = [segs[0].p0];
        // Walk the raw points the way dedupe does, consuming a spline segment
        // only where dedupe kept the next point.
        let k = 0;
        let last = pts[0];
        for (let i = 1; i < pts.length; i++) {
            if (dist(last, pts[i]) > 1e-6 && k < segs.length) {
                const s = segs[k++];
                for (let j = 1; j <= perSegment; j++) out.push(cubicAt(s, j / perSegment));
                last = pts[i];
            } else {
                const here = out[out.length - 1];
                for (let j = 1; j <= perSegment; j++) out.push(here);
            }
        }
        return out;
    }
    if (type === 'bezier' && (pts.length === 3 || pts.length === 4)) {
        const out: Pt[] = [];
        const n = perSegment * 2;
        for (let k = 0; k <= n; k++) {
            const t = k / n;
            out.push(pts.length === 3
                ? quadAt(pts[0], pts[1], pts[2], t)
                : cubicAt({ p0: pts[0], c1: pts[1], c2: pts[2], p1: pts[3] }, t));
        }
        return out;
    }
    return pts.slice();
}

/** Total length of a polyline. */
export function polylineLength(poly: Pt[]): number {
    let len = 0;
    for (let i = 1; i < poly.length; i++) len += dist(poly[i - 1], poly[i]);
    return len;
}

/** The point at fraction `f` (0..1) of a polyline's length, with its unit direction. */
export function pointAlong(poly: Pt[], f: number): { p: Pt; dir: Pt } {
    if (poly.length === 0) return { p: { x: 0, y: 0 }, dir: { x: 1, y: 0 } };
    if (poly.length === 1) return { p: poly[0], dir: { x: 1, y: 0 } };
    const total = polylineLength(poly);
    let target = Math.max(0, Math.min(1, f)) * total;
    for (let i = 1; i < poly.length; i++) {
        const seg = dist(poly[i - 1], poly[i]);
        if (target <= seg || i === poly.length - 1) {
            const t = seg ? Math.min(1, target / seg) : 0;
            const d = seg ? { x: (poly[i].x - poly[i - 1].x) / seg, y: (poly[i].y - poly[i - 1].y) / seg } : { x: 1, y: 0 };
            return { p: { x: poly[i - 1].x + (poly[i].x - poly[i - 1].x) * t, y: poly[i - 1].y + (poly[i].y - poly[i - 1].y) * t }, dir: d };
        }
        target -= seg;
    }
    return { p: poly[poly.length - 1], dir: { x: 1, y: 0 } };
}

/** Nearest point on a polyline. `index` is the segment (i to i+1) it falls on. */
export function nearestOnPolyline(poly: Pt[], p: Pt): { point: Pt; dist: number; index: number; t: number } | null {
    if (poly.length === 0) return null;
    if (poly.length === 1) return { point: poly[0], dist: dist(poly[0], p), index: 0, t: 0 };
    let best: { point: Pt; dist: number; index: number; t: number } | null = null;
    for (let i = 0; i < poly.length - 1; i++) {
        const a = poly[i], b = poly[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y;
        const len2 = dx * dx + dy * dy;
        let t = len2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2 : 0;
        t = Math.max(0, Math.min(1, t));
        const q = { x: a.x + dx * t, y: a.y + dy * t };
        const d = dist(q, p);
        if (!best || d < best.dist) best = { point: q, dist: d, index: i, t };
    }
    return best;
}

/** Proper crossings between two polylines (touching end to end counts too). */
export function polylineIntersections(a: Pt[], b: Pt[]): Pt[] {
    const out: Pt[] = [];
    if (a.length < 2 || b.length < 2) return out;
    const box = (poly: Pt[]) => {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const p of poly) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
        return { x0, y0, x1, y1 };
    };
    const ba = box(a), bb = box(b);
    if (ba.x1 < bb.x0 - 1e-9 || bb.x1 < ba.x0 - 1e-9 || ba.y1 < bb.y0 - 1e-9 || bb.y1 < ba.y0 - 1e-9) return out;
    for (let i = 0; i < a.length - 1; i++) {
        const p = a[i], p2 = a[i + 1];
        const rx = p2.x - p.x, ry = p2.y - p.y;
        for (let j = 0; j < b.length - 1; j++) {
            const q = b[j], q2 = b[j + 1];
            const sx = q2.x - q.x, sy = q2.y - q.y;
            const denom = rx * sy - ry * sx;
            if (Math.abs(denom) < 1e-12) continue;
            const qpx = q.x - p.x, qpy = q.y - p.y;
            const t = (qpx * sy - qpy * sx) / denom;
            const u = (qpx * ry - qpy * rx) / denom;
            if (t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) {
                const hit = { x: p.x + rx * t, y: p.y + ry * t };
                if (!out.some(o => dist(o, hit) < 0.5)) out.push(hit);
            }
        }
    }
    return out;
}

/** Ramer-Douglas-Peucker simplification of an open polyline. */
export function simplifyPolyline(pts: Pt[], eps: number): Pt[] {
    if (pts.length <= 2) return pts.slice();
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const stack: [number, number][] = [[0, pts.length - 1]];
    while (stack.length) {
        const [a, b] = stack.pop()!;
        const pa = pts[a], pb = pts[b];
        const dx = pb.x - pa.x, dy = pb.y - pa.y;
        const len = Math.hypot(dx, dy);
        let best = -1, bestD = eps;
        for (let i = a + 1; i < b; i++) {
            const d = len
                ? Math.abs((pts[i].x - pa.x) * dy - (pts[i].y - pa.y) * dx) / len
                : dist(pts[i], pa);
            if (d > bestD) { bestD = d; best = i; }
        }
        if (best >= 0) {
            keep[best] = 1;
            stack.push([a, best], [best, b]);
        }
    }
    return pts.filter((_, i) => keep[i]);
}

/**
 * A polygon whose edges follow the curves they run along: when two
 * consecutive vertices both lie on the same curve, the straight edge between
 * them is replaced by that stretch of the curve. This is how a shaded area
 * under a curved demand curve, or between two cost curves, hugs the lines.
 */
export function polygonFollowingCurves(verts: Pt[], polys: Pt[][], tol = 2.5): Pt[] {
    const n = verts.length;
    if (n < 2) return verts.slice();
    const out: Pt[] = [];
    for (let i = 0; i < n; i++) {
        const a = verts[i], b = verts[(i + 1) % n];
        out.push(a);
        let best: Pt[] | null = null;
        let bestLen = Infinity;
        for (const poly of polys) {
            if (poly.length < 2) continue;
            const na = nearestOnPolyline(poly, a), nb = nearestOnPolyline(poly, b);
            if (!na || !nb || na.dist > tol || nb.dist > tol) continue;
            const posA = na.index + na.t, posB = nb.index + nb.t;
            if (Math.abs(posA - posB) < 1e-9) continue;
            const inner: Pt[] = [];
            if (posA < posB) {
                for (let k = Math.floor(posA) + 1; k <= Math.ceil(posB) - 1; k++) inner.push(poly[k]);
            } else {
                for (let k = Math.ceil(posA) - 1; k >= Math.floor(posB) + 1; k--) inner.push(poly[k]);
            }
            const len = polylineLength([a, ...inner, b]);
            if (len < bestLen) { bestLen = len; best = inner; }
        }
        if (best) out.push(...best);
    }
    return out;
}

// ---------------------------------------------------------------------------
// Arrows
// ---------------------------------------------------------------------------

export const ARROW_DEFAULT_COLOR = '#111827';
export const ARROW_DEFAULT_WIDTH = 1.5;

export interface ArrowGeometry {
    /** The shaft, trimmed so it ends under the heads rather than past their tips. */
    shaftD: string;
    /** The full, untrimmed path (for hit testing and selection highlight). */
    fullD: string;
    /** Arrowhead triangles as SVG polygon `points` strings. */
    heads: string[];
    /** The curve's midpoint (where a bend handle sits). */
    mid: Pt;
    /** Quadratic control point (equals the chord midpoint when straight). */
    control: Pt;
    label: { x: number; y: number; anchor: 'start' | 'middle' | 'end'; baseline: 'auto' | 'central' | 'hanging' };
}

/** Quadratic control point that puts the curve's midpoint `bend * length` off the chord. */
export function arrowControlPoint(from: Pt, to: Pt, bend: number): Pt {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    // Left of the direction of travel as seen on screen (y grows downward).
    const nx = dy / len, ny = -dx / len;
    const off = 2 * bend * len;
    return { x: (from.x + to.x) / 2 + nx * off, y: (from.y + to.y) / 2 + ny * off };
}

/** Inverse of the bend: the bend that would put the arrow's midpoint at `mid`. */
export function bendFromMidpoint(from: Pt, to: Pt, mid: Pt): number {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    if (!len) return 0;
    const nx = dy / len, ny = -dx / len;
    const off = (mid.x - (from.x + to.x) / 2) * nx + (mid.y - (from.y + to.y) / 2) * ny;
    return off / len;
}

export function arrowGeometry(
    from: Pt,
    to: Pt,
    opts: { bend?: number; width?: number; heads?: Arrow['heads']; labelSide?: Arrow['labelSide']; style?: Arrow['style'] },
): ArrowGeometry {
    if (opts.style === 'brace') return braceGeometry(from, to, opts.labelSide ?? 'left', opts.width ?? ARROW_DEFAULT_WIDTH);
    const bend = opts.bend || 0;
    const width = opts.width ?? ARROW_DEFAULT_WIDTH;
    const heads = opts.heads ?? 'end';
    const c = arrowControlPoint(from, to, bend);
    const len = dist(from, to);
    const headLen = Math.min(6 + width * 3, Math.max(4, len * 0.45));
    const halfW = headLen * 0.42;

    const headAt = (tip: Pt, toward: Pt) => {
        const d = dist(tip, toward) || 1;
        const ux = (tip.x - toward.x) / d, uy = (tip.y - toward.y) / d;
        const bx = tip.x - ux * headLen, by = tip.y - uy * headLen;
        return `${fmt(tip.x)},${fmt(tip.y)} ${fmt(bx - uy * halfW)},${fmt(by + ux * halfW)} ${fmt(bx + uy * halfW)},${fmt(by - ux * halfW)}`;
    };

    // Trim the shaft under each head (by parameter, approximately by length).
    const trim = len ? Math.min(0.45, (headLen * 0.7) / len) : 0;
    const t0 = heads === 'both' ? trim : 0;
    const t1 = heads === 'none' ? 1 : 1 - trim;
    // Blossom of the quadratic: start f(a,a), control f(a,b), end f(b,b).
    const blossom = (u: number, v: number): Pt => ({
        x: (1 - u) * (1 - v) * from.x + ((1 - u) * v + u * (1 - v)) * c.x + u * v * to.x,
        y: (1 - u) * (1 - v) * from.y + ((1 - u) * v + u * (1 - v)) * c.y + u * v * to.y,
    });
    const s0 = blossom(t0, t0), sc = blossom(t0, t1), s1 = blossom(t1, t1);
    const shaftD = bend ? `M ${xy(s0)} Q ${xy(sc)} ${xy(s1)}` : `M ${xy(s0)} L ${xy(s1)}`;
    const fullD = bend ? `M ${xy(from)} Q ${xy(c)} ${xy(to)}` : `M ${xy(from)} L ${xy(to)}`;

    const headList: string[] = [];
    // Direction at an end of a quadratic is along the control polygon.
    if (heads === 'end' || heads === 'both') headList.push(headAt(to, bend ? c : from));
    if (heads === 'both') headList.push(headAt(from, bend ? c : to));

    const mid = quadAt(from, c, to, 0.5);
    // Label: on the bulge side when curved; otherwise above (or right of a
    // near-vertical arrow).
    const dx = to.x - from.x, dy = to.y - from.y;
    let nx = len ? dy / len : 0, ny = len ? -dx / len : -1;
    if (opts.labelSide) {
        if (opts.labelSide === 'right') { nx = -nx; ny = -ny; }
    } else if (bend) {
        if (bend < 0) { nx = -nx; ny = -ny; }
    } else if (ny > 0.2 || (Math.abs(ny) <= 0.2 && nx < 0)) {
        nx = -nx; ny = -ny;
    }
    const gap = 8 + width;
    const lx = mid.x + nx * gap, ly = mid.y + ny * gap;
    const anchor = nx > 0.45 ? 'start' : nx < -0.45 ? 'end' : 'middle';
    const baseline = ny < -0.45 ? 'auto' : ny > 0.45 ? 'hanging' : 'central';
    return { shaftD, fullD, heads: headList, mid, control: c, label: { x: lx, y: ly, anchor, baseline } };
}

/**
 * A curly brace spanning from-to, its point facing `side` (left or right of
 * the from-to direction as seen on screen), for marking a gap.
 */
function braceGeometry(from: Pt, to: Pt, side: 'left' | 'right', width: number): ArrowGeometry {
    const L = dist(from, to);
    const ux = L ? (to.x - from.x) / L : 1, uy = L ? (to.y - from.y) / L : 0;
    // Normal toward the brace's point.
    let nx = uy, ny = -ux;
    if (side === 'right') { nx = -nx; ny = -ny; }
    const h = Math.max(3, Math.min(9, L / 4));
    // Local coordinates: a along the span, b toward the point.
    const P = (a: number, b: number): Pt => ({ x: from.x + ux * a + nx * b, y: from.y + uy * a + ny * b });
    const half = h / 2;
    const d = [
        `M ${xy(P(0, 0))}`,
        `Q ${xy(P(0, half))} ${xy(P(half, half))}`,
        `L ${xy(P(Math.max(half, L / 2 - half), half))}`,
        `Q ${xy(P(L / 2, half))} ${xy(P(L / 2, h))}`,
        `Q ${xy(P(L / 2, half))} ${xy(P(Math.min(L - half, L / 2 + half), half))}`,
        `L ${xy(P(L - half, half))}`,
        `Q ${xy(P(L, half))} ${xy(P(L, 0))}`,
    ].join(' ');
    const tip = P(L / 2, h);
    const gap = 6 + width;
    const anchor: 'start' | 'middle' | 'end' = nx > 0.45 ? 'start' : nx < -0.45 ? 'end' : 'middle';
    const baseline: 'auto' | 'central' | 'hanging' = ny < -0.45 ? 'auto' : ny > 0.45 ? 'hanging' : 'central';
    return {
        shaftD: d,
        fullD: d,
        heads: [],
        mid: tip,
        control: tip,
        label: { x: tip.x + nx * gap, y: tip.y + ny * gap, anchor, baseline },
    };
}

// ---------------------------------------------------------------------------
// Curve labels
// ---------------------------------------------------------------------------

/**
 * Where a curve's label goes: just past the chosen end, continuing the curve's
 * direction there, anchored so the text sits clear of the line.
 */
export function curveLabelPlacement(poly: Pt[], position: 'end' | 'start' = 'end', gap = 8) {
    const n = poly.length;
    if (n === 0) return { x: 0, y: 0, anchor: 'start' as const, baseline: 'central' as const };
    const end = position === 'start' ? poly[0] : poly[n - 1];
    // Direction over the last few pixels, skipping duplicate samples.
    let ux = 1, uy = 0;
    for (let k = 1; k < n; k++) {
        const prev = position === 'start' ? poly[k] : poly[n - 1 - k];
        const d = dist(end, prev);
        if (d > 3 || k === n - 1) {
            if (d > 1e-6) { ux = (end.x - prev.x) / d; uy = (end.y - prev.y) / d; }
            break;
        }
    }
    const anchor: 'start' | 'middle' | 'end' = ux > 0.38 ? 'start' : ux < -0.38 ? 'end' : 'middle';
    const baseline: 'auto' | 'central' | 'hanging' = uy < -0.38 ? 'auto' : uy > 0.38 ? 'hanging' : 'central';
    return { x: end.x + ux * gap, y: end.y + uy * gap, anchor, baseline };
}

// ---------------------------------------------------------------------------
// Labels with subscripts
// ---------------------------------------------------------------------------

/**
 * The next label in a sequence: "D_1" gives "D_2", "AD_{3}" gives "AD_{4}".
 * Returns null when the label carries no trailing number.
 */
export function incrementSubscript(label: string): string | null {
    const braced = label.match(/^(.*_\{)(\d+)(\})$/);
    if (braced) return `${braced[1]}${parseInt(braced[2], 10) + 1}${braced[3]}`;
    const plain = label.match(/^(.*_)(\d+)$/);
    if (plain) return `${plain[1]}${parseInt(plain[2], 10) + 1}`;
    return null;
}

/**
 * A short symbol for an axis, for automatic point labels: "Price (P)" gives
 * "P". A trailing unit in brackets is not a symbol: "Price ($)" and
 * "Quantity (units)" fall through to the name, giving P and Q, and
 * "Inflation rate (%)" gives π.
 */
export function axisSymbol(label: string): string | null {
    if (typeof label !== 'string' || !label) return null;
    const paren = label.match(/\(([^()]*)\)\s*$/);
    if (paren) {
        // A symbol: a capital or Greek letter with up to two more letters
        // (P, PL, MPC, π), or one lower-case letter (r, i, q), optionally with
        // a subscript. Units ($, %, kg, units, euros) are not.
        const inner = paren[1].trim();
        if (/^(?:[A-ZͰ-Ͽ][A-Za-zͰ-Ͽ]{0,2}|[a-z])(?:_\{?[A-Za-z0-9]+\}?)?$/.test(inner)) return inner;
    }
    const trimmed = label.replace(/\s*\([^()]*\)\s*$/, '').trim();
    if (!trimmed) return null;
    if (trimmed.length <= 3 && !/\s/.test(trimmed)) return trimmed;
    const known: [RegExp, string][] = [
        [/real\s+(gdp|output)|national\s+(income|output)/i, 'Y'],
        [/price\s+level/i, 'PL'],
        [/^quantity/i, 'Q'],
        [/^price/i, 'P'],
        [/interest\s+rate/i, 'r'],
        [/wage/i, 'W'],
        [/exchange\s+rate/i, 'ER'],
        [/inflation/i, 'π'],
        [/unemployment/i, 'U'],
    ];
    for (const [re, sym] of known) if (re.test(trimmed)) return sym;
    return null;
}

export type { Point };
