/**
 * Pure, immutable edits on DiagramData used by the editor: element keys,
 * vertices, delete, move, duplicate-and-shift, curve type conversion. Nothing
 * here touches React or the DOM, and nothing mutates its input.
 */
import type { AnnotationPoint, Arrow, Curve, DiagramData, Point } from '../types';
import { incrementSubscript, pointAlong, sampleCurvePts } from './diagramGeometry';

export type ElemType = 'curve' | 'region' | 'annotation' | 'textLabel' | 'arrow';

export const elemKey = (type: ElemType, index: number) => `${type}-${index}`;

export function parseKey(key: string): { type: ElemType; index: number } {
    const dash = key.lastIndexOf('-');
    return { type: key.slice(0, dash) as ElemType, index: parseInt(key.slice(dash + 1), 10) };
}

export type VertexRef =
    | { kind: 'curve'; i: number; pi: number }
    | { kind: 'region'; i: number; pi: number }
    | { kind: 'annotation'; i: number }
    | { kind: 'textLabel'; i: number }
    | { kind: 'arrowFrom'; i: number }
    | { kind: 'arrowTo'; i: number };

export const vertexElemKey = (ref: VertexRef): string => {
    switch (ref.kind) {
        case 'curve': return elemKey('curve', ref.i);
        case 'region': return elemKey('region', ref.i);
        case 'annotation': return elemKey('annotation', ref.i);
        case 'textLabel': return elemKey('textLabel', ref.i);
        default: return elemKey('arrow', ref.i);
    }
};

export const sameRef = (a: VertexRef, b: VertexRef) =>
    a.kind === b.kind && a.i === b.i && ('pi' in a ? a.pi === (b as { pi: number }).pi : true);

/** Which drop lines a point draws: dropLines when set, else from showDottedLines. */
export const dropLinesOf = (a: AnnotationPoint): 'both' | 'x' | 'y' | 'none' =>
    a.dropLines ?? (a.showDottedLines ? 'both' : 'none');

/** Deep copy, cheap enough for diagrams (a few hundred numbers). */
export const cloneData = (d: DiagramData): DiagramData => JSON.parse(JSON.stringify(d));

/** Is this curve point a bezier control point (off the curve)? */
export const isControlPoint = (c: Curve, pi: number) =>
    c.type === 'bezier' && (c.points.length === 3 || c.points.length === 4) && pi > 0 && pi < c.points.length - 1;

export function getVertex(d: DiagramData, ref: VertexRef): Point | null {
    switch (ref.kind) {
        case 'curve': return d.curves[ref.i]?.points[ref.pi] ?? null;
        case 'region': return d.shadedRegions[ref.i]?.points[ref.pi] ?? null;
        case 'annotation': { const a = d.annotatedPoints[ref.i]; return a ? { x: a.x, y: a.y } : null; }
        case 'textLabel': { const l = d.textLabels?.[ref.i]; return l ? { x: l.x, y: l.y } : null; }
        case 'arrowFrom': return d.arrows?.[ref.i]?.from ?? null;
        case 'arrowTo': return d.arrows?.[ref.i]?.to ?? null;
    }
}

/** Sets a vertex on an already-cloned diagram. */
export function setVertexMut(d: DiagramData, ref: VertexRef, p: Point) {
    switch (ref.kind) {
        case 'curve': if (d.curves[ref.i]?.points[ref.pi]) d.curves[ref.i].points[ref.pi] = { x: p.x, y: p.y }; break;
        case 'region': if (d.shadedRegions[ref.i]?.points[ref.pi]) d.shadedRegions[ref.i].points[ref.pi] = { x: p.x, y: p.y }; break;
        case 'annotation': if (d.annotatedPoints[ref.i]) { d.annotatedPoints[ref.i].x = p.x; d.annotatedPoints[ref.i].y = p.y; } break;
        case 'textLabel': if (d.textLabels?.[ref.i]) { d.textLabels[ref.i].x = p.x; d.textLabels[ref.i].y = p.y; } break;
        case 'arrowFrom': if (d.arrows?.[ref.i]) d.arrows[ref.i].from = { x: p.x, y: p.y }; break;
        case 'arrowTo': if (d.arrows?.[ref.i]) d.arrows[ref.i].to = { x: p.x, y: p.y }; break;
    }
}

/** Every vertex of one element. */
export function elementVertices(d: DiagramData, key: string): { ref: VertexRef; p: Point }[] {
    const { type, index: i } = parseKey(key);
    const out: { ref: VertexRef; p: Point }[] = [];
    if (type === 'curve') d.curves[i]?.points.forEach((p, pi) => out.push({ ref: { kind: 'curve', i, pi }, p }));
    else if (type === 'region') d.shadedRegions[i]?.points.forEach((p, pi) => out.push({ ref: { kind: 'region', i, pi }, p }));
    else if (type === 'annotation') { const a = d.annotatedPoints[i]; if (a) out.push({ ref: { kind: 'annotation', i }, p: { x: a.x, y: a.y } }); }
    else if (type === 'textLabel') { const l = d.textLabels?.[i]; if (l) out.push({ ref: { kind: 'textLabel', i }, p: { x: l.x, y: l.y } }); }
    else if (type === 'arrow') {
        const a = d.arrows?.[i];
        if (a) { out.push({ ref: { kind: 'arrowFrom', i }, p: a.from }); out.push({ ref: { kind: 'arrowTo', i }, p: a.to }); }
    }
    return out;
}

/** Every element key in the diagram. */
export function allElementKeys(d: DiagramData): string[] {
    return [
        ...d.curves.map((_, i) => elemKey('curve', i)),
        ...d.shadedRegions.map((_, i) => elemKey('region', i)),
        ...d.annotatedPoints.map((_, i) => elemKey('annotation', i)),
        ...(d.textLabels ?? []).map((_, i) => elemKey('textLabel', i)),
        ...(d.arrows ?? []).map((_, i) => elemKey('arrow', i)),
    ];
}

/** Every vertex in the diagram (text labels excluded: they are not geometry). */
export function allVertices(d: DiagramData): { ref: VertexRef; p: Point }[] {
    return allElementKeys(d).filter(k => !k.startsWith('textLabel-')).flatMap(k => elementVertices(d, k));
}

/** Data-space tolerance for "the same point", relative to the axis ranges. */
export const coincideTol = (d: DiagramData) =>
    1e-4 * Math.max(d.xAxis.max - d.xAxis.min, d.yAxis.max - d.yAxis.min, 1);

export const coincident = (a: Point, b: Point, tol: number) => Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;

/**
 * Vertices of OTHER elements sitting exactly on `p` (shared corners, a shaded
 * region's vertex on a curve's end, an arrow ending on a point): with "move
 * together" on, these follow when that point is dragged.
 */
export function coincidentVertices(d: DiagramData, p: Point, excludeKeys: Set<string>): VertexRef[] {
    const tol = coincideTol(d);
    return allVertices(d)
        .filter(v => !excludeKeys.has(vertexElemKey(v.ref)))
        .filter(v => !(v.ref.kind === 'curve' && isControlPoint(d.curves[v.ref.i], v.ref.pi)))
        .filter(v => coincident(v.p, p, tol))
        .map(v => v.ref);
}

export function deleteElements(d: DiagramData, keys: Set<string>): DiagramData {
    const by = (type: ElemType) => new Set([...keys].map(parseKey).filter(k => k.type === type).map(k => k.index));
    const c = by('curve'), r = by('region'), a = by('annotation'), t = by('textLabel'), ar = by('arrow');
    return {
        ...d,
        curves: d.curves.filter((_, i) => !c.has(i)),
        shadedRegions: d.shadedRegions.filter((_, i) => !r.has(i)),
        annotatedPoints: d.annotatedPoints.filter((_, i) => !a.has(i)),
        ...(d.textLabels ? { textLabels: d.textLabels.filter((_, i) => !t.has(i)) } : {}),
        ...(d.arrows ? { arrows: d.arrows.filter((_, i) => !ar.has(i)) } : {}),
    };
}

/**
 * Moves whole elements by (dx, dy), starting from `start` (the diagram as it
 * was when the drag began, so repeated moves never accumulate error). With
 * `together`, vertices of other elements that coincide with a moved vertex
 * move too.
 */
export function translateElements(start: DiagramData, keys: string[], dx: number, dy: number, together: boolean): DiagramData {
    const d = cloneData(start);
    const keySet = new Set(keys);
    const moved: VertexRef[] = keys.flatMap(k => elementVertices(start, k).map(v => v.ref));
    if (together) {
        const tol = coincideTol(start);
        const others = allVertices(start).filter(v => !keySet.has(vertexElemKey(v.ref)));
        const origins = moved.map(r => getVertex(start, r)).filter((p): p is Point => !!p);
        for (const o of others) {
            if (o.ref.kind === 'curve' && isControlPoint(start.curves[o.ref.i], o.ref.pi)) continue;
            if (origins.some(p => coincident(p, o.p, tol))) moved.push(o.ref);
        }
    }
    for (const ref of moved) {
        const p = getVertex(start, ref);
        if (p) setVertexMut(d, ref, { x: p.x + dx, y: p.y + dy });
    }
    // A moved region takes its placed label along.
    for (const k of keys) {
        const { type, index } = parseKey(k);
        const lp = type === 'region' ? start.shadedRegions[index]?.labelPoint : undefined;
        if (lp) d.shadedRegions[index].labelPoint = { x: lp.x + dx, y: lp.y + dy };
    }
    return d;
}

/** Turns a curve into another type, keeping its shape as far as possible. */
export function convertCurve(c: Curve, type: 'linear' | 'spline'): Curve {
    if (c.type === 'bezier' && (c.points.length === 3 || c.points.length === 4)) {
        // Sample the bezier at evenly spaced parameters: the curve passes
        // through these, unlike the old control points.
        const n = c.points.length === 3 ? 2 : 3;
        const poly = sampleCurvePts('bezier', c.points, 30);
        const pts: Point[] = [];
        for (let k = 0; k <= n; k++) pts.push(poly[Math.round((k / n) * (poly.length - 1))]);
        return { ...c, type, points: pts };
    }
    return { ...c, type, points: c.points.map(p => ({ ...p })) };
}

/** 'out' / 'in' scale the curve away from / toward the origin (a PPC growing or shrinking). */
export type ShiftDirection = 'left' | 'right' | 'up' | 'down' | 'out' | 'in';

/** Does the curve run from one axis to the other (a PPC)? */
function spansBothAxes(c: Curve, d: DiagramData): boolean {
    if (c.points.length < 2) return false;
    const tolX = (d.xAxis.max - d.xAxis.min) * 0.03, tolY = (d.yAxis.max - d.yAxis.min) * 0.03;
    const a = c.points[0], b = c.points[c.points.length - 1];
    const onY = (p: Point) => Math.abs(p.x - d.xAxis.min) <= tolX;
    const onX = (p: Point) => Math.abs(p.y - d.yAxis.min) <= tolY;
    return (onY(a) && onX(b)) || (onX(a) && onY(b));
}

/**
 * The natural "increase" direction for a curve: outward for a curve running
 * from axis to axis (PPC), up for a flat line, otherwise right.
 */
export function defaultShiftDirection(c: Curve, increase = true, d?: DiagramData): ShiftDirection {
    if (d && spansBothAxes(c, d)) return increase ? 'out' : 'in';
    const ys = c.points.map(p => p.y);
    const xs = c.points.map(p => p.x);
    const flat = c.type === 'horizontal' || (Math.max(...ys) - Math.min(...ys) < 1e-9 && Math.max(...xs) - Math.min(...xs) > 1e-9);
    if (flat) return increase ? 'up' : 'down';
    return increase ? 'right' : 'left';
}

/**
 * Relabels "D" to "D_1" / "D_2" style pairs for a shifted copy. `used` holds
 * the labels already on the diagram: the copy takes the next number not among
 * them, so shifting D_1 again (or a second S_1) gives D_3, not another D_2.
 */
export function shiftedLabels(label: string, used: ReadonlySet<string> = new Set()): { original: string; copy: string } {
    if (!label) return { original: label, copy: label };
    const free = (first: string) => {
        let next: string | null = first;
        for (let guard = 0; next && used.has(next) && guard < 1000; guard++) next = incrementSubscript(next);
        return next ?? first;
    };
    const next = incrementSubscript(label);
    if (next) return { original: label, copy: free(next) };
    // "D", "AD", "SRAS": no spaces, so a numbered subscript reads naturally.
    // Keep the name as it is if D_1 is already another curve's.
    if (!/\s/.test(label) && !label.includes('_') && !used.has(`${label}_1`)) {
        return { original: `${label}_1`, copy: free(`${label}_2`) };
    }
    return { original: label, copy: free(`${label}_2`) };
}

/**
 * Duplicates curves shifted in a direction (the core IB move: D_1 to D_2),
 * and adds a shift arrow from each original to its copy. Returns the new
 * diagram and the keys of the copies (to select them).
 *
 * `toPx`/`fromPx` map data to screen space, so the arrow can be placed and
 * trimmed in pixels whatever the axis ranges are.
 */
export function duplicateShifted(
    d: DiagramData,
    curveIndices: number[],
    dir: ShiftDirection,
    toPx: (p: Point) => Point,
    fromPx: (p: Point) => Point,
    fraction = 0.15,
): { data: DiagramData; newKeys: string[] } {
    const out = cloneData(d);
    out.arrows = out.arrows ? [...out.arrows] : [];
    const newKeys: string[] = [];
    const xr = d.xAxis.max - d.xAxis.min, yr = d.yAxis.max - d.yAxis.min;
    const dx = dir === 'right' ? xr * fraction : dir === 'left' ? -xr * fraction : 0;
    const dy = dir === 'up' ? yr * fraction : dir === 'down' ? -yr * fraction : 0;
    const scale = dir === 'out' ? 1 + fraction : dir === 'in' ? 1 / (1 + fraction) : 1;
    const ox = d.xAxis.min, oy = d.yAxis.min;
    const move = (p: Point): Point => scale !== 1
        ? { x: ox + (p.x - ox) * scale, y: oy + (p.y - oy) * scale }
        : { x: p.x + dx, y: p.y + dy };
    const stamp = Date.now();
    // Curve labels in use, kept up to date as copies are added, so no two
    // curves end up with the same label.
    const used = new Set(d.curves.map(c => c.label).filter((l): l is string => typeof l === 'string' && !!l));

    curveIndices.forEach((ci, n) => {
        const orig = d.curves[ci];
        if (!orig) return;
        const labels = shiftedLabels(orig.label, used);
        used.add(labels.original);
        used.add(labels.copy);
        out.curves[ci] = { ...out.curves[ci], label: labels.original };
        let points = orig.points.map(move);
        // A straight line pushed past the axes is trimmed back inside them,
        // so its end (and label) stays on the diagram.
        if (points.length === 2 && orig.type !== 'bezier' && orig.type !== 'spline') {
            const clipped = clipSegment(points[0], points[1], d.xAxis.min, d.xAxis.max, d.yAxis.min, d.yAxis.max);
            if (clipped) points = clipped;
        }
        const copy: Curve = {
            ...JSON.parse(JSON.stringify(orig)),
            id: `curve-${stamp}-${n}`,
            label: labels.copy,
            locked: false,
            points,
        };
        out.curves.push(copy);
        newKeys.push(elemKey('curve', out.curves.length - 1));

        // Arrow: from a point a quarter of the way down from the original's
        // upper end (usually clear of the equilibrium) to the same point on
        // the copy, trimmed so the head does not sit on the line.
        const poly = sampleCurvePts(orig.type, orig.points.map(toPx));
        if (poly.length < 2) return;
        const upperIsStart = poly[0].y < poly[poly.length - 1].y; // screen y grows downward
        // Scaling (a PPC): the arrow leaves from the middle, pointing outward.
        const along = pointAlong(poly, scale !== 1 ? 0.5 : upperIsStart ? 0.25 : 0.75).p;
        const a = fromPx(along);
        const b = move(a);
        const pa = toPx(a), pb = toPx(b);
        const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
        const gap = Math.min(6, len * 0.2);
        const ux = len ? (pb.x - pa.x) / len : 0, uy = len ? (pb.y - pa.y) / len : 0;
        const arrow: Arrow = {
            id: `arrow-${stamp}-${n}`,
            from: fromPx({ x: pa.x + ux * gap, y: pa.y + uy * gap }),
            to: fromPx({ x: pb.x - ux * gap, y: pb.y - uy * gap }),
            color: '#111827',
            width: 1.5,
            heads: 'end',
        };
        out.arrows!.push(arrow);
    });
    return { data: out, newKeys };
}

/** Liang-Barsky: the part of segment a-b inside the box, or null if none. */
export function clipSegment(a: Point, b: Point, x0: number, x1: number, y0: number, y1: number): [Point, Point] | null {
    const dx = b.x - a.x, dy = b.y - a.y;
    let t0 = 0, t1 = 1;
    const edges: [number, number][] = [[-dx, a.x - x0], [dx, x1 - a.x], [-dy, a.y - y0], [dy, y1 - a.y]];
    for (const [p, q] of edges) {
        if (p === 0) { if (q < 0) return null; continue; }
        const r = q / p;
        if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
        else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
    if (t1 - t0 < 1e-6) return null;
    return [{ x: a.x + dx * t0, y: a.y + dy * t0 }, { x: a.x + dx * t1, y: a.y + dy * t1 }];
}

/** Converts a hex colour to an rgba() fill with the given alpha. */
export function toFillColor(color: string, alpha = 0.25): string {
    const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/i);
    if (!hex) {
        const rgba = color.match(/^rgba?\(([^)]+)\)$/i);
        if (rgba) {
            const [r, g, b] = rgba[1].split(',').map(s => s.trim());
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        return color;
    }
    let h = hex[1];
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** The solid colour behind a fill (rgba or #rrggbbaa), for colour swatch matching. */
export function solidColor(color: string | undefined): string {
    if (!color) return '';
    const rgba = color.match(/^rgba?\(([^)]+)\)$/i);
    if (rgba) {
        const [r, g, b] = rgba[1].split(',').map(s => parseInt(s.trim(), 10));
        return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
    }
    if (/^#[0-9a-f]{8}$/i.test(color)) return color.slice(0, 7);
    return color;
}
