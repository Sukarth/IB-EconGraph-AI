import React, { useMemo, useRef, useEffect, useState, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { Columns2, Link2, Plus, Rows2, Trash2 } from 'lucide-react';
import { DiagramData, Point, EditorTool, EditorSettings, Curve, ShadedRegion, TextLabel, Arrow } from '../types';
import { usePortalTooltip } from './usePortalTooltip';
import SelectionPanel from './SelectionPanel';
import {
    curvePathD, sampleCurvePts, arrowGeometry, ARROW_DEFAULT_COLOR, ARROW_DEFAULT_WIDTH,
    polylineIntersections, nearestOnPolyline, simplifyPolyline, polygonFollowingCurves, bendFromMidpoint,
    axisSymbol, type Pt,
} from '../utils/diagramGeometry';
import {
    elemKey, parseKey, cloneData, elementVertices, allVertices, allElementKeys, vertexElemKey, isControlPoint,
    setVertexMut, getVertex, coincidentVertices, coincident, coincideTol, deleteElements, translateElements,
    convertCurve, duplicateShifted, defaultShiftDirection, toFillColor, dropLinesOf, type VertexRef, type ShiftDirection,
} from '../utils/diagramEdit';
import { traceFillRegion } from '../utils/areaFill';
import { labelSpans, SCRIPT_SCALE, pointLabelPlacement, polygonCentroid, layoutCurveLabels, layoutAxisLabels } from '../utils/diagramLayout';
import {
    figureLayout, panelData, withPanel, carryLinks, panelAt, panelScale, linkSegment, linkEndPx, alignLink, sharedAxis,
    verticesAtLinkEnd, moveVerticesTo, addPanel, removePanel, defaultLink, panelTitleOf, LINK_DEFAULTS, MAX_PANELS,
} from '../utils/panels';

export interface DataChangeOptions {
    /**
     * A live update in the middle of a gesture (dragging). The editor shows it
     * but does not record an undo step; the gesture's final state arrives as a
     * normal (non-transient) change when the mouse is released.
     */
    transient?: boolean;
}

/**
 * Double-clicking a label asks the app to edit it. `panel` says which panel
 * of a multi-panel figure the element belongs to (absent or 0 = the main one).
 */
export type LabelEditHandler = (type: string, index: number, currentValue: string, panel?: number) => void;

interface DiagramRendererProps {
    data: DiagramData;
    onDataChange?: (newData: DiagramData, options?: DataChangeOptions) => void;
    width?: number;
    height?: number;
    className?: string;
    onDownloadReady?: (url: string) => void;
    readOnly?: boolean;
    activeTool?: EditorTool;
    settings?: EditorSettings;
    activeColor?: string;
    strokeWidth?: number;
    zoom?: number;
    onZoomChange?: (zoom: number) => void;
    pan?: { x: number; y: number };
    onPanChange?: (pan: { x: number; y: number }) => void;
    onLabelEdit?: LabelEditHandler;
    /** Colours offered in the selection panel. */
    palette?: string[];
}

const PADDING = 60;
const HANDLE_RADIUS = 6;
const DEFAULT_PALETTE = ['#111827', '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b', '#0f766e'];
const DEFAULT_SETTINGS: EditorSettings = { showGrid: true, gridSize: 10, snapToGrid: true, snapToPoints: true, moveTogether: true, snapThreshold: 8 };
const NO_PAN = { x: 0, y: 0 };

/**
 * Text with subscripts (P_1, Q_{opt}), superscripts (P^*) and line breaks
 * (\n). The span layout lives in utils/diagramLayout, shared with the
 * template thumbnails.
 */
const FormattedText = ({ text, x, y, className, textAnchor = "middle", dominantBaseline, style, ...props }: any) => {
    const spans = useMemo(() => {
        // Labels are required by the generation schema but not guaranteed by it:
        // OpenRouter has no schema, and a diagram can also be hand-edited or
        // predate a field. Rendering nothing beats taking the canvas down with
        // a `length of undefined` on the whole diagram.
        // An empty line becomes a no-break space (' ') so it keeps its height.
        return labelSpans(text, dominantBaseline);
    }, [text, dominantBaseline]);

    const isInteractive = !!props.onDoubleClick || !!props.onMouseDown;

    return (
        <text
            x={x}
            y={y}
            className={className}
            textAnchor={textAnchor}
            dominantBaseline={dominantBaseline}
            style={{
                userSelect: 'none',
                cursor: isInteractive ? 'pointer' : 'default',
                pointerEvents: isInteractive ? 'all' : 'none',
                ...style
            }}
            {...props}
        >
            {spans.map((s, index) => (
                <tspan
                    key={index}
                    x={s.newLine ? x : undefined}
                    dy={s.dy === '0em' ? undefined : s.dy}
                    fontSize={s.script ? `${SCRIPT_SCALE}em` : undefined}
                >
                    {s.content}
                </tspan>
            ))}
        </text>
    );
};

type SnapKind = 'vertex' | 'intersection' | 'curve' | 'axis' | 'align' | 'grid' | 'free';
interface SnapResult { p: Point; kind: SnapKind; guideX?: number; guideY?: number }

type Drawing =
    | { tool: 'line' | 'curve'; mode: 'drag' | 'click'; points: Point[]; cursor: Point; path: Pt[]; downClient: { x: number; y: number } }
    | { tool: 'arrow'; from: Point; cursor: Point }
    | { tool: 'fill'; points: Point[]; cursor: Point | null };

type Drag =
    | { kind: 'vertex'; refs: VertexRef[]; startData: DiagramData; excludeKeys: Set<string>; moved: boolean }
    | { kind: 'bend'; i: number; startData: DiagramData; moved: boolean }
    | { kind: 'label'; i: number; startData: DiagramData; startClient: { x: number; y: number }; start: Point; moved: boolean }
    | { kind: 'regionLabel'; i: number; startData: DiagramData; startPt: Point; start: Point; moved: boolean }
    | { kind: 'move'; keys: string[]; startData: DiagramData; startPt: Point; statics: Point[]; moved: boolean }
    | { kind: 'pan'; startClient: { x: number; y: number }; initialPan: { x: number; y: number } }
    | { kind: 'box'; start: Point; current: Point; additive: boolean; base: Set<string> };

/**
 * translateElements, except that text labels take nothing along: with "move
 * together" a label resting on a curve's end would otherwise drag that end
 * with it. Geometry moves first (with its coincident vertices, which never
 * include labels), then the labels on their own.
 */
const moveElements = (start: DiagramData, keys: string[], dx: number, dy: number, together: boolean): DiagramData => {
    const isLabel = (k: string) => parseKey(k).type === 'textLabel';
    const labels = keys.filter(isLabel);
    if (!together || !labels.length) return translateElements(start, keys, dx, dy, together);
    const moved = translateElements(start, keys.filter(k => !isLabel(k)), dx, dy, true);
    return translateElements(moved, labels, dx, dy, false);
};

const isTypingTarget = (t: EventTarget | null) => {
    const el = t as HTMLElement | null;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
};

/** What the figure forwards to a panel: its pointer handlers and a little state. */
interface PanelHandlers {
    down: (e: React.MouseEvent) => void;
    move: (e: React.MouseEvent) => void;
    up: (e: React.MouseEvent) => void;
    leave: (e: React.MouseEvent) => void;
    /** In the middle of a drag or a half-drawn shape. */
    busy: () => boolean;
    clearHover: () => void;
    clearSelection: () => void;
    /**
     * The figure was replaced from outside (undo, a remote update, AI):
     * drop a drag in progress. Drags rebuild every frame from the state at
     * their start, so the next move would bring the replaced figure back.
     */
    abortDrag: () => void;
    /** Panels were added or removed: drop everything in progress. */
    reset: () => void;
}

interface PanelCanvasProps {
    /** This panel's axes and elements (the whole diagram for a single panel). */
    data: DiagramData;
    onDataChange?: (newData: DiagramData, options?: DataChangeOptions) => void;
    /** This panel's canvas size. */
    width: number;
    height: number;
    /** Where the panel's canvas sits in the figure. */
    offset: Point;
    /** Width of the whole figure (the SVG's viewBox), to turn screen pixels into canvas units. */
    figureWidth: number;
    svgRef: React.RefObject<SVGSVGElement | null>;
    clipId: string;
    readOnly: boolean;
    activeTool: EditorTool;
    settings: EditorSettings;
    activeColor: string;
    strokeWidth: number;
    zoom: number;
    pan: { x: number; y: number };
    onPanChange?: (pan: { x: number; y: number }) => void;
    onLabelEdit?: (type: string, index: number, currentValue: string) => void;
    palette: string[];
    /** The tools act on this panel: it owns the keyboard and the selection bar. */
    active: boolean;
    /** Where this panel puts its selection bar / hint (only the active panel). */
    barEl: HTMLElement | null;
    handlers: React.MutableRefObject<(PanelHandlers | undefined)[]>;
    index: number;
    /** Whether keys pressed now are meant for the editor, not another part of the page. */
    ownsKeys: () => boolean;
}

/**
 * One diagram: its drawing, and all the editing on it (select, drag, snap,
 * draw, fill, erase). A figure with side panels draws one of these per panel,
 * each in its own translated group; a single diagram is just panel 0.
 */
const PanelCanvas: React.FC<PanelCanvasProps> = ({
    data,
    onDataChange,
    width,
    height,
    offset,
    figureWidth,
    svgRef,
    clipId,
    readOnly,
    activeTool,
    settings,
    activeColor,
    strokeWidth,
    zoom,
    pan,
    onPanChange,
    onLabelEdit,
    palette,
    active,
    barEl,
    handlers,
    index,
    ownsKeys,
}) => {
    const { showTooltip, hideTooltip } = usePortalTooltip({ delay: 400, placement: 'bottom' });
    const [drag, setDrag] = useState<Drag | null>(null);
    const [drawing, setDrawing] = useState<Drawing | null>(null);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [hovered, setHovered] = useState<string | null>(null);
    const [snapMark, setSnapMark] = useState<SnapResult | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    useEffect(() => {
        if (!notice) return;
        const t = window.setTimeout(() => setNotice(null), 5000);
        return () => window.clearTimeout(t);
    }, [notice]);

    const editable = !readOnly && !!onDataChange;
    const isSelectTool = activeTool === 'select' || activeTool === 'boxSelect';
    const textLabels = data.textLabels ?? [];
    const arrows = data.arrows ?? [];
    const showAxes = data.showAxes !== false;

    const change = useCallback((d: DiagramData, transient = false) => {
        onDataChange?.(d, transient ? { transient: true } : undefined);
    }, [onDataChange]);

    // ----- Scales -------------------------------------------------------
    const xRange = (data.xAxis.max - data.xAxis.min) || 1;
    const yRange = (data.yAxis.max - data.yAxis.min) || 1;
    const plot = { x0: PADDING, y0: PADDING, x1: width - PADDING, y1: height - PADDING };
    const mapX = useCallback((x: number) => PADDING + (x - data.xAxis.min) / xRange * (width - 2 * PADDING), [data.xAxis.min, xRange, width]);
    const mapY = useCallback((y: number) => (height - PADDING) - (y - data.yAxis.min) / yRange * (height - 2 * PADDING), [data.yAxis.min, yRange, height]);
    const invMapX = useCallback((sx: number) => ((sx - PADDING) / (width - 2 * PADDING)) * xRange + data.xAxis.min, [data.xAxis.min, xRange, width]);
    const invMapY = useCallback((sy: number) => ((height - PADDING - sy) / (height - 2 * PADDING)) * yRange + data.yAxis.min, [data.yAxis.min, yRange, height]);
    const toPx = useCallback((p: Point): Pt => ({ x: mapX(p.x), y: mapY(p.y) }), [mapX, mapY]);
    const toData = useCallback((p: Pt): Point => ({ x: invMapX(p.x), y: invMapY(p.y) }), [invMapX, invMapY]);
    const clampData = useCallback((p: Point): Point => ({
        x: Math.max(data.xAxis.min, Math.min(data.xAxis.max, p.x)),
        y: Math.max(data.yAxis.min, Math.min(data.yAxis.max, p.y)),
    }), [data.xAxis.min, data.xAxis.max, data.yAxis.min, data.yAxis.max]);
    const pxDist = (a: Point, b: Point) => { const pa = toPx(a), pb = toPx(b); return Math.hypot(pa.x - pb.x, pa.y - pb.y); };

    // Where the axes cross. Normally the bottom-left corner; when a range
    // spans zero (a Phillips curve, a J-curve, a current account balance) the
    // axis sits at zero instead, and drop lines end there.
    const originData = {
        x: data.xAxis.min < 0 && data.xAxis.max > 0 ? 0 : data.xAxis.min,
        y: data.yAxis.min < 0 && data.yAxis.max > 0 ? 0 : data.yAxis.min,
    };
    const axisXpx = mapX(originData.x); // the vertical (y) axis line
    const axisYpx = mapY(originData.y); // the horizontal (x) axis line

    /** Pointer position in this panel's own canvas units. */
    const getSVGPoint = useCallback((clientX: number, clientY: number) => {
        if (!svgRef.current) return { x: 0, y: 0 };
        const pt = svgRef.current.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const ctm = svgRef.current.getScreenCTM();
        if (!ctm) return { x: 0, y: 0 };
        const svgP = pt.matrixTransform(ctm.inverse());
        return { x: svgP.x - pan.x - offset.x, y: svgP.y - pan.y - offset.y };
    }, [pan, offset.x, offset.y, svgRef]);
    const pointerData = (e: { clientX: number; clientY: number }): Point => toData(getSVGPoint(e.clientX, e.clientY));

    // ----- Geometry caches ------------------------------------------------
    const curvePolys = useMemo(
        () => data.curves.map(c => sampleCurvePts(c.type, (c.points ?? []).map(toPx))),
        [data.curves, toPx],
    );
    const guideSegs = useMemo(() => data.annotatedPoints.flatMap((a, i) => {
        const mode = dropLinesOf(a);
        const p = toPx(a);
        const segs: { i: number; poly: Pt[] }[] = [];
        if (mode === 'both' || mode === 'x') segs.push({ i, poly: [p, { x: p.x, y: axisYpx }] });
        if (mode === 'both' || mode === 'y') segs.push({ i, poly: [p, { x: axisXpx, y: p.y }] });
        return segs;
    }), [data.annotatedPoints, toPx, axisXpx, axisYpx]);
    const intersections = useMemo(() => {
        const items: { owner: string; poly: Pt[]; isCurve: boolean }[] = [
            ...curvePolys.map((poly, i) => ({ owner: elemKey('curve', i), poly, isCurve: true })),
            ...guideSegs.map(g => ({ owner: elemKey('annotation', g.i), poly: g.poly, isCurve: false })),
            ...(showAxes ? [
                { owner: 'axis-x', poly: [{ x: plot.x0, y: axisYpx }, { x: plot.x1, y: axisYpx }], isCurve: false },
                { owner: 'axis-y', poly: [{ x: axisXpx, y: plot.y1 }, { x: axisXpx, y: plot.y0 }], isCurve: false },
            ] : []),
        ];
        const out: { p: Pt; owners: string[] }[] = [];
        for (let a = 0; a < items.length; a++) {
            for (let b = a + 1; b < items.length; b++) {
                if (!items[a].isCurve && !items[b].isCurve) continue;
                if (items[a].owner === items[b].owner) continue;
                for (const hit of polylineIntersections(items[a].poly, items[b].poly)) {
                    out.push({ p: hit, owners: [items[a].owner, items[b].owner] });
                }
            }
        }
        return out;
    }, [curvePolys, guideSegs, showAxes, axisXpx, axisYpx, plot.x0, plot.x1, plot.y0, plot.y1]);

    // Curve label positions: past the curve's end, kept on the diagram, pushed
    // apart when two would overlap (curves ending at the same spot), then
    // moved by the curve's own labelOffset.
    const curveLabelPlaces = useMemo(
        () => layoutCurveLabels(data.curves, curvePolys, { plot: { x0: plot.x0, y0: plot.y0, x1: plot.x1, y1: plot.y1 }, axisXpx, axisYpx, width }, showAxes),
        [data.curves, curvePolys, showAxes, axisXpx, axisYpx, width, plot.x0, plot.x1, plot.y0, plot.y1],
    );

    // Axis-foot labels (P_1 / P_2 on the y axis, Q_1 / Q_2 on the x axis):
    // spread apart along their axis when values are too close to read.
    const axisLabelPos = useMemo(() => layoutAxisLabels(data.annotatedPoints, { mapX, mapY }), [data.annotatedPoints, mapX, mapY]);

    // ----- Snapping ----------------------------------------------------------
    const snapTol = Math.max(8, settings.snapThreshold || 8) + 2; // screen units
    const gridSnap = useCallback((v: number) => {
        const g = settings.gridSize || 10;
        return Math.round(v / g) * g;
    }, [settings.gridSize]);

    /**
     * Where a pointer position snaps to, in priority order: existing points and
     * curve intersections, the axes, onto a curve, alignment with an existing
     * point, then the grid. Alt bypasses it. With `shift` and a `from` point
     * the result is constrained to horizontal, vertical or 45 degrees.
     */
    const snapPoint = (raw: Point, o: { exclude?: Set<string>; alt?: boolean; shift?: boolean; from?: Point; noCurve?: boolean; noGrid?: boolean } = {}): SnapResult => {
        let p = clampData(raw);
        const exclude = o.exclude ?? new Set<string>();
        const settingsGrid = settings.snapToGrid && !o.noGrid;
        if (o.shift && o.from) {
            const from = o.from;
            const v = { x: p.x - from.x, y: p.y - from.y };
            const dirs = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 1, y: -1 }];
            let best: Point | null = null, bestD = Infinity;
            for (const d of dirs) {
                const t = (v.x * d.x + v.y * d.y) / (d.x * d.x + d.y * d.y);
                const q = { x: from.x + d.x * t, y: from.y + d.y * t };
                const dd = pxDist(q, p);
                if (dd < bestD) { bestD = dd; best = q; }
            }
            p = clampData(best!);
            if (settingsGrid && !o.alt) {
                if (Math.abs(p.x - from.x) < 1e-9) p = { x: p.x, y: gridSnap(p.y) };
                else if (Math.abs(p.y - from.y) < 1e-9) p = { x: gridSnap(p.x), y: p.y };
            }
            return { p, kind: 'align' };
        }
        if (o.alt) return { p, kind: 'free' };
        const px = toPx(p);

        if (settings.snapToPoints) {
            let best: { p: Point; d: number; kind: SnapKind } | null = null;
            const consider = (q: Point, kind: SnapKind) => {
                const d = pxDist(q, p);
                if (d < snapTol && (!best || d < best.d)) best = { p: q, d, kind };
            };
            for (const v of allVertices(data)) {
                if (exclude.has(vertexElemKey(v.ref))) continue;
                if (v.ref.kind === 'curve' && isControlPoint(data.curves[v.ref.i], v.ref.pi)) continue;
                consider(v.p, 'vertex');
            }
            data.annotatedPoints.forEach((a, i) => {
                if (exclude.has(elemKey('annotation', i))) return;
                const mode = dropLinesOf(a);
                if (mode === 'both' || mode === 'x') consider({ x: a.x, y: originData.y }, 'vertex');
                if (mode === 'both' || mode === 'y') consider({ x: originData.x, y: a.y }, 'vertex');
            });
            for (const it of intersections) {
                if (it.owners.some(ow => exclude.has(ow))) continue;
                consider(toData(it.p), 'intersection');
            }
            if (best) return { p: clampData((best as { p: Point }).p), kind: (best as { kind: SnapKind }).kind };

            const nearYAxis = showAxes && Math.abs(px.x - axisXpx) < snapTol * 0.8;
            const nearXAxis = showAxes && Math.abs(px.y - axisYpx) < snapTol * 0.8;
            if (nearYAxis || nearXAxis) {
                const q = { ...p };
                if (nearYAxis) q.x = originData.x; else if (settingsGrid) q.x = gridSnap(q.x);
                if (nearXAxis) q.y = originData.y; else if (settingsGrid) q.y = gridSnap(q.y);
                return { p: clampData(q), kind: 'axis' };
            }

            // Alignment with an existing point, horizontally or vertically.
            let ax: number | undefined, ay: number | undefined, dxBest = 5, dyBest = 5;
            const align = (q: Point) => {
                const qp = toPx(q);
                const dx = Math.abs(qp.x - px.x), dy = Math.abs(qp.y - px.y);
                if (dx < dxBest) { dxBest = dx; ax = q.x; }
                if (dy < dyBest) { dyBest = dy; ay = q.y; }
            };
            for (const v of allVertices(data)) {
                if (exclude.has(vertexElemKey(v.ref))) continue;
                if (v.ref.kind === 'curve' && isControlPoint(data.curves[v.ref.i], v.ref.pi)) continue;
                align(v.p);
            }
            for (const it of intersections) if (!it.owners.some(ow => exclude.has(ow))) align(toData(it.p));

            if (!o.noCurve) {
                let bestC: { p: Pt; d: number; i: number } | null = null;
                curvePolys.forEach((poly, i) => {
                    if (exclude.has(elemKey('curve', i))) return;
                    const n = nearestOnPolyline(poly, px);
                    if (n && n.dist < snapTol * 0.8 && (!bestC || n.dist < bestC.d)) bestC = { p: n.point, d: n.dist, i };
                });
                if (bestC) {
                    const c = bestC as { p: Pt; d: number; i: number };
                    // On a curve and level with / straight above an existing
                    // point: snap to exactly that spot on the curve (the price
                    // on D above the MC = MR output, ATC at that output).
                    const poly = curvePolys[c.i];
                    const lines: { line: Pt[]; gx?: number; gy?: number }[] = [];
                    if (ax !== undefined) lines.push({ line: [{ x: mapX(ax), y: plot.y0 - 1000 }, { x: mapX(ax), y: plot.y1 + 1000 }], gx: ax });
                    if (ay !== undefined) lines.push({ line: [{ x: plot.x0 - 1000, y: mapY(ay) }, { x: plot.x1 + 1000, y: mapY(ay) }], gy: ay });
                    let bestA: { p: Pt; d: number; gx?: number; gy?: number } | null = null;
                    for (const l of lines) {
                        for (const hit of polylineIntersections(poly, l.line)) {
                            const dd = Math.hypot(hit.x - px.x, hit.y - px.y);
                            if (dd < snapTol && (!bestA || dd < bestA.d)) bestA = { p: hit, d: dd, gx: l.gx, gy: l.gy };
                        }
                    }
                    if (bestA) {
                        const b = bestA as { p: Pt; gx?: number; gy?: number };
                        const q = toData(b.p);
                        if (b.gx !== undefined) q.x = b.gx;
                        if (b.gy !== undefined) q.y = b.gy;
                        return { p: clampData(q), kind: 'intersection', guideX: b.gx, guideY: b.gy };
                    }
                    return { p: clampData(toData(c.p)), kind: 'curve' };
                }
            }

            if (ax !== undefined || ay !== undefined) {
                const q = {
                    x: ax ?? (settingsGrid ? gridSnap(p.x) : p.x),
                    y: ay ?? (settingsGrid ? gridSnap(p.y) : p.y),
                };
                return { p: clampData(q), kind: 'align', guideX: ax, guideY: ay };
            }
        }
        if (settingsGrid) return { p: clampData({ x: gridSnap(p.x), y: gridSnap(p.y) }), kind: 'grid' };
        return { p, kind: 'free' };
    };

    // ----- Element helpers --------------------------------------------------
    const isSelected = (key: string) => selected.has(key);

    const selectionKeysInRect = (a: Point, b: Point): Set<string> => {
        const pa = toPx(a), pb = toPx(b);
        const x0 = Math.min(pa.x, pb.x), x1 = Math.max(pa.x, pb.x), y0 = Math.min(pa.y, pb.y), y1 = Math.max(pa.y, pb.y);
        const inside = (p: Pt) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
        const out = new Set<string>();
        curvePolys.forEach((poly, i) => { if (poly.some(inside)) out.add(elemKey('curve', i)); });
        data.shadedRegions.forEach((r, i) => { if (r.points.map(toPx).some(inside)) out.add(elemKey('region', i)); });
        data.annotatedPoints.forEach((pt, i) => { if (inside(toPx(pt))) out.add(elemKey('annotation', i)); });
        textLabels.forEach((l, i) => { if (inside(toPx(l))) out.add(elemKey('textLabel', i)); });
        arrows.forEach((ar, i) => { if (inside(toPx(ar.from)) || inside(toPx(ar.to))) out.add(elemKey('arrow', i)); });
        return out;
    };

    const eraseKey = (key: string) => {
        if (!editable) return;
        change(deleteElements(data, new Set([key])));
        setSelected(new Set());
        setHovered(null);
    };

    const deleteSelected = useCallback(() => {
        if (!editable || selected.size === 0) return;
        change(deleteElements(data, selected));
        setSelected(new Set());
    }, [editable, selected, data, change]);

    const duplicateShift = useCallback((dir?: ShiftDirection, opposite = false) => {
        if (!editable) return;
        const idx = [...selected].map(parseKey).filter(k => k.type === 'curve' && data.curves[k.index]).map(k => k.index);
        if (!idx.length) return;
        const d = dir ?? defaultShiftDirection(data.curves[idx[0]], !opposite, data);
        const res = duplicateShifted(data, idx, d, toPx, toData);
        change(res.data);
        setSelected(new Set(res.newKeys));
    }, [editable, selected, data, toPx, toData, change]);

    /** Statics for move snapping: points of everything not being moved. */
    const staticSnapPoints = (movingKeys: Set<string>): Point[] => {
        const pts: Point[] = [];
        for (const v of allVertices(data)) {
            if (movingKeys.has(vertexElemKey(v.ref))) continue;
            if (v.ref.kind === 'curve' && isControlPoint(data.curves[v.ref.i], v.ref.pi)) continue;
            pts.push(v.p);
        }
        for (const it of intersections) if (!it.owners.some(o => movingKeys.has(o))) pts.push(toData(it.p));
        return pts;
    };

    const startMove = (e: React.MouseEvent, keys: Set<string>) => {
        const lockedOnly = [...keys].every(k => { const { type, index } = parseKey(k); return type === 'curve' && data.curves[index]?.locked; });
        if (lockedOnly) return;
        setDrag({ kind: 'move', keys: [...keys], startData: data, startPt: pointerData(e), statics: staticSnapPoints(keys), moved: false });
    };

    const startVertexDrag = (refs: VertexRef[]) => {
        let all = [...refs];
        // A text label is not geometry: it often rests exactly on a curve's
        // end (the label tool snaps to points), but dragging it away must not
        // reshape that curve.
        if (settings.moveTogether && refs[0].kind !== 'textLabel') {
            const p = getVertex(data, refs[0]);
            if (p) all = all.concat(coincidentVertices(data, p, new Set(refs.map(vertexElemKey))));
        }
        setDrag({ kind: 'vertex', refs: all, startData: data, excludeKeys: new Set(all.map(vertexElemKey)), moved: false });
    };

    /** Mouse down on an element (curve, region, point, label, arrow). */
    const handleElementMouseDown = (e: React.MouseEvent, key: string) => {
        if (e.button !== 0) return;
        if (activeTool === 'eraser' && editable) {
            e.stopPropagation();
            e.preventDefault();
            eraseKey(key);
            return;
        }
        const { type, index } = parseKey(key);
        if (activeTool === 'label' && type === 'textLabel' && editable) {
            e.stopPropagation();
            e.preventDefault();
            handleLabelEdit('textLabel', index);
            return;
        }
        if (!editable || !isSelectTool) return; // drawing tools draw on top
        e.stopPropagation();
        e.preventDefault();
        const multi = e.ctrlKey || e.metaKey || e.shiftKey;
        let sel = new Set(selected);
        if (multi) {
            if (sel.has(key)) { sel.delete(key); setSelected(sel); return; }
            sel.add(key);
        } else if (!sel.has(key)) {
            sel = new Set([key]);
        }
        setSelected(sel);
        if (sel.size === 1 && (type === 'annotation' || type === 'textLabel')) {
            startVertexDrag([type === 'annotation' ? { kind: 'annotation', i: index } : { kind: 'textLabel', i: index }]);
        } else {
            startMove(e, sel);
        }
    };

    const handleElementEnter = (e: React.MouseEvent, key: string) => {
        setHovered(key);
        if (activeTool === 'eraser' && editable && (e.buttons & 1)) eraseKey(key);
    };

    // ----- Label editing ---------------------------------------------------
    const handleLabelEdit = (type: string, index: number) => {
        if (readOnly || !onLabelEdit) return;
        let currentLabel = "";
        if (type === 'curve') currentLabel = data.curves[index]?.label ?? '';
        if (type === 'annotation') currentLabel = data.annotatedPoints[index]?.label ?? '';
        if (type === 'annotationX') currentLabel = data.annotatedPoints[index]?.xLabel ?? '';
        if (type === 'annotationY') currentLabel = data.annotatedPoints[index]?.yLabel ?? '';
        if (type === 'axisX') currentLabel = data.xAxis.label;
        if (type === 'axisY') currentLabel = data.yAxis.label;
        if (type === 'region') currentLabel = data.shadedRegions[index]?.label ?? '';
        if (type === 'textLabel') currentLabel = textLabels[index]?.text ?? '';
        if (type === 'arrow') currentLabel = arrows[index]?.label ?? '';
        onLabelEdit(type, index, currentLabel);
    };

    // ----- Creating elements ---------------------------------------------
    const addCurve = (points: Point[], tool: 'line' | 'curve') => {
        // Drop accidental double points.
        const pts: Point[] = [];
        for (const p of points) if (!pts.length || pxDist(pts[pts.length - 1], p) > 2) pts.push(p);
        if (pts.length < 2) { setDrawing(null); return; }
        let finalPts = pts;
        if (tool === 'curve' && pts.length === 2) {
            // A straight sketch: give it a gentle bow away from the origin
            // (the usual PPC / indifference shape) so it reads as a curve and
            // has a middle point to drag.
            const a = toPx(pts[0]), b = toPx(pts[1]);
            const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
            let nx = dy / len, ny = -dx / len;
            if (nx - ny < 0) { nx = -nx; ny = -ny; }
            finalPts = [pts[0], clampData(toData({ x: (a.x + b.x) / 2 + nx * len * 0.12, y: (a.y + b.y) / 2 + ny * len * 0.12 })), pts[1]];
        }
        const curve: Curve = {
            id: `curve-${Date.now()}`,
            label: '',
            color: activeColor,
            type: tool === 'curve' ? 'spline' : 'linear',
            width: strokeWidth,
            points: finalPts,
        };
        const d = { ...data, curves: [...data.curves, curve] };
        change(d);
        setSelected(new Set([elemKey('curve', d.curves.length - 1)]));
        setDrawing(null);
    };

    const addArrow = (from: Point, to: Point) => {
        if (pxDist(from, to) < 8) { setDrawing(null); return; }
        const arrow: Arrow = {
            id: `arrow-${Date.now()}`,
            from, to,
            color: activeColor,
            width: Math.max(1, Math.round(strokeWidth * 0.75 * 2) / 2),
            heads: 'end',
        };
        const d = { ...data, arrows: [...arrows, arrow] };
        change(d);
        setSelected(new Set([elemKey('arrow', d.arrows.length - 1)]));
        setDrawing(null);
    };

    const addRegion = (pxPoints: Pt[]) => {
        if (pxPoints.length < 3) return;
        const region: ShadedRegion = {
            id: `region-${Date.now()}`,
            label: '',
            color: toFillColor(activeColor, 0.3),
            points: pxPoints.map(p => clampData(toData(p))),
        };
        const d = { ...data, shadedRegions: [...data.shadedRegions, region] };
        change(d);
        setSelected(new Set([elemKey('region', d.shadedRegions.length - 1)]));
    };

    const finishFillPolygon = (points: Point[]) => {
        setDrawing(null);
        if (points.length < 3) return;
        // Edges between two points on the same curve follow that curve.
        const followed = polygonFollowingCurves(points.map(toPx), [...curvePolys, ...guideSegs.map(g => g.poly)]);
        addRegion(followed);
    };

    const bucketFill = (raw: Point) => {
        const boundaries = [...curvePolys, ...guideSegs.map(g => g.poly)];
        if (showAxes) {
            boundaries.push([{ x: plot.x0, y: axisYpx }, { x: plot.x1, y: axisYpx }]);
            boundaries.push([{ x: axisXpx, y: plot.y0 }, { x: axisXpx, y: plot.y1 }]);
        }
        const poly = traceFillRegion({
            plot, boundaries, seed: toPx(clampData(raw)),
            rejectOpen: showAxes && axisYpx === plot.y1 && axisXpx === plot.x0,
        });
        if (poly === 'open') {
            setNotice('That area is not closed off (a line stops short of an axis). Click points along the lines to outline it instead.');
            return;
        }
        if (poly) addRegion(poly);
    };

    const nextPointNumber = () => data.annotatedPoints.length + 1;

    const addPoint = (p: Point) => {
        const tol = coincideTol(data);
        const existing = data.annotatedPoints.findIndex(a => coincident(a, p, tol));
        if (existing >= 0) { setSelected(new Set([elemKey('annotation', existing)])); return; }
        const n = nextPointNumber();
        const xs = axisSymbol(data.xAxis.label);
        const ys = axisSymbol(data.yAxis.label);
        const d = {
            ...data,
            annotatedPoints: [...data.annotatedPoints, {
                x: p.x, y: p.y,
                label: `E_${n}`,
                showDottedLines: true,
                labelPosition: 'top-right' as const,
                color: activeColor,
                ...(xs ? { xLabel: `${xs}_${n}` } : {}),
                ...(ys ? { yLabel: `${ys}_${n}` } : {}),
            }],
        };
        change(d);
        setSelected(new Set([elemKey('annotation', d.annotatedPoints.length - 1)]));
    };

    const addTextLabel = (p: Point) => {
        const label: TextLabel = {
            id: `label-${Date.now()}`,
            x: p.x, y: p.y,
            text: 'Label',
            fontSize: 14,
            color: activeColor,
            fontWeight: 'normal',
        };
        const d = { ...data, textLabels: [...textLabels, label] };
        change(d);
        const idx = d.textLabels.length - 1;
        setSelected(new Set([elemKey('textLabel', idx)]));
        onLabelEdit?.('textLabel', idx, 'Label');
    };

    // ----- Curve vertex editing ------------------------------------------
    const insertCurveVertex = (curveIndex: number, e: React.MouseEvent) => {
        const original = data.curves[curveIndex];
        if (!original || original.locked) return;
        const c = original.type === 'bezier' ? convertCurve(original, 'spline')
            : original.type === 'vertical' || original.type === 'horizontal' ? { ...original, type: 'linear' as const } : original;
        const px = getSVGPoint(e.clientX, e.clientY);
        const poly = sampleCurvePts(c.type, c.points.map(toPx));
        const n = nearestOnPolyline(poly, px);
        if (!n) return;
        const seg = c.type === 'spline' && c.points.length >= 3 ? Math.min(c.points.length - 2, Math.floor(n.index / 24)) : n.index;
        const p = clampData(toData(n.point));
        // Too close to an existing point: nothing to add.
        if (c.points.some(q => pxDist(q, p) < 6)) return;
        const points = [...c.points.slice(0, seg + 1), p, ...c.points.slice(seg + 1)];
        const d = cloneData(data);
        d.curves[curveIndex] = { ...c, points };
        change(d);
        setSelected(new Set([elemKey('curve', curveIndex)]));
    };

    const removeVertex = (refs: VertexRef[]) => {
        const d = cloneData(data);
        let changed = false;
        for (const r of refs) {
            if (r.kind === 'curve') {
                const c = d.curves[r.i];
                if (c && (c.type === 'linear' || c.type === 'spline') && c.points.length > 2) {
                    c.points.splice(r.pi, 1); changed = true; break;
                }
            } else if (r.kind === 'region') {
                const rg = d.shadedRegions[r.i];
                if (rg && rg.points.length > 3) { rg.points.splice(r.pi, 1); changed = true; break; }
            }
        }
        if (changed) change(d);
    };

    // ----- Mouse handling ----------------------------------------------------
    const handleMouseDown = (e: React.MouseEvent) => {
        if (activeTool === 'pan' || e.button === 2 || e.button === 1) {
            e.preventDefault();
            setDrag({ kind: 'pan', startClient: { x: e.clientX, y: e.clientY }, initialPan: { ...pan } });
            return;
        }
        if (!editable || e.button !== 0) return;
        const raw = pointerData(e);
        const opts = { alt: e.altKey };

        switch (activeTool) {
            case 'select':
            case 'boxSelect': {
                const additive = e.ctrlKey || e.metaKey || e.shiftKey;
                const start = clampData(raw);
                setDrag({ kind: 'box', start, current: start, additive, base: additive ? new Set(selected) : new Set() });
                if (!additive) setSelected(new Set());
                return;
            }
            case 'line':
            case 'curve': {
                const last = drawing && drawing.tool === activeTool ? drawing.points[drawing.points.length - 1] : undefined;
                const s = snapPoint(raw, { ...opts, shift: e.shiftKey, from: last });
                if (drawing && drawing.tool === activeTool && drawing.mode === 'click') {
                    if (last && pxDist(last, s.p) < 5) { addCurve(drawing.points, activeTool); return; }
                    setDrawing({ ...drawing, points: [...drawing.points, s.p], cursor: s.p });
                } else {
                    setSelected(new Set());
                    setDrawing({ tool: activeTool, mode: 'drag', points: [s.p], cursor: s.p, path: [getSVGPoint(e.clientX, e.clientY)], downClient: { x: e.clientX, y: e.clientY } });
                }
                return;
            }
            case 'arrow': {
                const s = snapPoint(raw, { ...opts, noGrid: true });
                setSelected(new Set());
                setDrawing({ tool: 'arrow', from: s.p, cursor: s.p });
                return;
            }
            case 'point': {
                const s = snapPoint(raw, opts);
                addPoint(s.p);
                return;
            }
            case 'label': {
                const s = snapPoint(raw, { ...opts, noCurve: true });
                addTextLabel(s.p);
                return;
            }
            case 'fill': {
                const s = snapPoint(raw, opts);
                if (drawing && drawing.tool === 'fill') {
                    const pts = drawing.points;
                    if (pts.length >= 3 && (pxDist(pts[0], s.p) < 10 || pxDist(pts[pts.length - 1], s.p) < 4)) {
                        finishFillPolygon(pts);
                        return;
                    }
                    if (pts.length && pxDist(pts[pts.length - 1], s.p) < 4) return;
                    setDrawing({ ...drawing, points: [...pts, s.p] });
                    return;
                }
                // On a line, a point or an axis: start outlining a shape.
                // Anywhere else: shade the enclosed area under the click.
                const onSomething = s.kind === 'vertex' || s.kind === 'intersection' || s.kind === 'curve' || s.kind === 'axis';
                setSelected(new Set());
                if (onSomething || e.shiftKey) setDrawing({ tool: 'fill', points: [s.p], cursor: s.p });
                else bucketFill(raw);
                return;
            }
            default:
                return;
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (drag?.kind === 'pan') {
            // Screen pixels to SVG units (covers both zoom and fit-to-box scaling).
            const rect = svgRef.current?.getBoundingClientRect();
            const k = rect && rect.width ? figureWidth / rect.width : 1 / zoom;
            onPanChange?.({
                x: drag.initialPan.x + (e.clientX - drag.startClient.x) * k,
                y: drag.initialPan.y + (e.clientY - drag.startClient.y) * k,
            });
            return;
        }
        if (!editable) return;
        const raw = pointerData(e);

        if (drag) {
            if (drag.kind === 'box') {
                setDrag({ ...drag, current: clampData(raw) });
                const inRect = selectionKeysInRect(drag.start, clampData(raw));
                setSelected(new Set([...drag.base, ...inRect]));
                return;
            }
            if (drag.kind === 'vertex') {
                const s = snapPoint(raw, {
                    exclude: drag.excludeKeys,
                    alt: e.altKey,
                    noGrid: drag.refs.every(r => r.kind === 'arrowFrom' || r.kind === 'arrowTo' || r.kind === 'textLabel'),
                });
                const d = cloneData(drag.startData);
                for (const ref of drag.refs) setVertexMut(d, ref, s.p);
                // Keep vertical / horizontal lines aligned while reshaping.
                for (const ref of drag.refs) {
                    if (ref.kind !== 'curve') continue;
                    const c = d.curves[ref.i];
                    if (c?.type === 'vertical') c.points = c.points.map(q => ({ ...q, x: s.p.x }));
                    if (c?.type === 'horizontal') c.points = c.points.map(q => ({ ...q, y: s.p.y }));
                }
                change(d, true);
                setSnapMark(s);
                if (!drag.moved) setDrag({ ...drag, moved: true });
                return;
            }
            if (drag.kind === 'regionLabel') {
                const d = cloneData(drag.startData);
                if (d.shadedRegions[drag.i]) {
                    d.shadedRegions[drag.i].labelPoint = clampData({
                        x: drag.start.x + raw.x - drag.startPt.x,
                        y: drag.start.y + raw.y - drag.startPt.y,
                    });
                }
                change(d, true);
                if (!drag.moved) setDrag({ ...drag, moved: true });
                return;
            }
            if (drag.kind === 'label') {
                const rect = svgRef.current?.getBoundingClientRect();
                const k = rect && rect.width ? figureWidth / rect.width : 1;
                const off = {
                    x: Math.round(drag.start.x + (e.clientX - drag.startClient.x) * k),
                    y: Math.round(drag.start.y + (e.clientY - drag.startClient.y) * k),
                };
                const d = cloneData(drag.startData);
                if (d.curves[drag.i]) {
                    if (off.x || off.y) d.curves[drag.i].labelOffset = off; else delete d.curves[drag.i].labelOffset;
                }
                change(d, true);
                if (!drag.moved) setDrag({ ...drag, moved: true });
                return;
            }
            if (drag.kind === 'bend') {
                const a = drag.startData.arrows?.[drag.i];
                if (!a) return;
                let bend = bendFromMidpoint(toPx(a.from), toPx(a.to), getSVGPoint(e.clientX, e.clientY));
                bend = Math.abs(bend) < 0.04 ? 0 : Math.round(bend * 100) / 100;
                bend = Math.max(-1, Math.min(1, bend));
                const d = cloneData(drag.startData);
                if (bend) d.arrows![drag.i].bend = bend; else delete d.arrows![drag.i].bend;
                change(d, true);
                if (!drag.moved) setDrag({ ...drag, moved: true });
                return;
            }
            if (drag.kind === 'move') {
                let dx = raw.x - drag.startPt.x, dy = raw.y - drag.startPt.y;
                if (!e.altKey) {
                    const verts = drag.keys.flatMap(k => elementVertices(drag.startData, k))
                        .filter(v => !(v.ref.kind === 'curve' && isControlPoint(drag.startData.curves[v.ref.i], v.ref.pi)))
                        .slice(0, 80);
                    let best: { d: number; ddx: number; ddy: number } | null = null;
                    if (settings.snapToPoints) {
                        for (const v of verts) {
                            const moved = { x: v.p.x + dx, y: v.p.y + dy };
                            for (const c of drag.statics) {
                                const dd = pxDist(moved, c);
                                if (dd < snapTol && (!best || dd < best.d)) best = { d: dd, ddx: c.x - moved.x, ddy: c.y - moved.y };
                            }
                        }
                    }
                    if (best) { dx += best.ddx; dy += best.ddy; }
                    else if (settings.snapToGrid && verts.length) {
                        const v0 = verts[0].p;
                        dx = gridSnap(v0.x + dx) - v0.x;
                        dy = gridSnap(v0.y + dy) - v0.y;
                    }
                }
                if (e.shiftKey) { if (Math.abs(dx) / xRange > Math.abs(dy) / yRange) dy = 0; else dx = 0; }
                change(moveElements(drag.startData, drag.keys, dx, dy, settings.moveTogether), true);
                if (!drag.moved) setDrag({ ...drag, moved: true });
                return;
            }
            return;
        }

        if (drawing) {
            if (drawing.tool === 'line' || drawing.tool === 'curve') {
                const last = drawing.points[drawing.points.length - 1];
                const s = snapPoint(raw, { alt: e.altKey, shift: e.shiftKey, from: last });
                setSnapMark(s);
                setDrawing({
                    ...drawing,
                    cursor: s.p,
                    path: drawing.mode === 'drag' ? [...drawing.path, getSVGPoint(e.clientX, e.clientY)] : drawing.path,
                });
            } else if (drawing.tool === 'arrow') {
                const s = snapPoint(raw, { alt: e.altKey, shift: e.shiftKey, from: drawing.from, noGrid: true });
                setSnapMark(s);
                setDrawing({ ...drawing, cursor: s.p });
            } else if (drawing.tool === 'fill') {
                const s = snapPoint(raw, { alt: e.altKey });
                setSnapMark(s);
                setDrawing({ ...drawing, cursor: s.p });
            }
            return;
        }

        if (['line', 'curve', 'arrow', 'point', 'fill', 'label'].includes(activeTool)) {
            const s = snapPoint(raw, { alt: e.altKey, noCurve: activeTool === 'label', noGrid: activeTool === 'arrow' });
            setSnapMark(s.kind === 'free' ? null : s);
        }
    };

    const handleMouseUp = (e: React.MouseEvent) => {
        if (drag) {
            if ((drag.kind === 'vertex' || drag.kind === 'bend' || drag.kind === 'move' || drag.kind === 'label' || drag.kind === 'regionLabel') && drag.moved) {
                change(data); // commit the gesture as one undo step
            }
            setDrag(null);
            setSnapMark(null);
            return;
        }
        if (drawing && (drawing.tool === 'line' || drawing.tool === 'curve') && drawing.mode === 'drag') {
            const moved = Math.hypot(e.clientX - drawing.downClient.x, e.clientY - drawing.downClient.y) > 5;
            if (!moved) {
                // A click, not a drag: keep adding points with further clicks.
                setDrawing({ ...drawing, mode: 'click' });
                return;
            }
            const start = drawing.points[0];
            const end = drawing.cursor;
            if (drawing.tool === 'line') {
                addCurve([start, end], 'line');
            } else {
                // Sketch: simplify the freehand path to a few points the
                // smooth curve passes through.
                let eps = 12;
                let simp = simplifyPolyline(drawing.path, eps);
                while (simp.length > 6) { eps *= 1.5; simp = simplifyPolyline(drawing.path, eps); }
                const mids = simp.slice(1, -1)
                    .map(p => clampData(toData(p)))
                    .filter(p => pxDist(p, start) > 12 && pxDist(p, end) > 12);
                addCurve([start, ...mids, end], 'curve');
            }
            setSnapMark(null);
            return;
        }
        if (drawing && drawing.tool === 'arrow') {
            addArrow(drawing.from, drawing.cursor);
            setSnapMark(null);
        }
    };

    const handleMouseLeave = (e: React.MouseEvent) => {
        setSnapMark(null);
        // The release may happen outside the canvas, where it never reaches
        // us: end drags and drag-drawn shapes (an arrow, a sketched line or
        // curve) here, or the preview would keep following the pointer with
        // the button up and the next press would silently drop the shape.
        const dragDrawing = drawing && (drawing.tool === 'arrow' || ((drawing.tool === 'line' || drawing.tool === 'curve') && drawing.mode === 'drag'));
        if (drag || dragDrawing) handleMouseUp(e);
    };

    // The figure routes pointer events here (see DiagramRenderer).
    handlers.current[index] = {
        down: handleMouseDown,
        move: handleMouseMove,
        up: handleMouseUp,
        leave: handleMouseLeave,
        busy: () => !!drag || !!drawing,
        clearHover: () => setSnapMark(null),
        clearSelection: () => setSelected(prev => (prev.size ? new Set() : prev)),
        abortDrag: () => {
            setDrag(d => (d && 'startData' in d ? null : d));
            setSnapMark(null);
        },
        reset: () => {
            setDrawing(null);
            setDrag(null);
            setSnapMark(null);
            setSelected(prev => (prev.size ? new Set() : prev));
        },
    };

    // Another panel took over the tools: drop this one's half-drawn shape and selection.
    useEffect(() => {
        if (active) return;
        setDrawing(null);
        setSnapMark(null);
        setSelected(prev => (prev.size ? new Set() : prev));
        setDrag(d => (d?.kind === 'box' ? null : d));
    }, [active]);

    // ----- Keyboard -------------------------------------------------------------
    const finishDrawing = useCallback(() => {
        if (!drawing) return false;
        if ((drawing.tool === 'line' || drawing.tool === 'curve') && drawing.points.length >= 2) { addCurve(drawing.points, drawing.tool); return true; }
        if (drawing.tool === 'fill' && drawing.points.length >= 3) { finishFillPolygon(drawing.points); return true; }
        return false;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [drawing, data, activeColor, strokeWidth]);

    useEffect(() => {
        if (readOnly || !active) return;
        const onKey = (e: KeyboardEvent) => {
            if (isTypingTarget(e.target)) return;
            const mod = e.ctrlKey || e.metaKey;
            if (e.key === 'Enter') {
                if (finishDrawing()) e.preventDefault();
                return;
            }
            if (e.key === 'Escape') {
                if (drawing) setDrawing(null);
                else if (selected.size) setSelected(new Set());
                setDrag(d => (d?.kind === 'box' ? null : d));
                return;
            }
            if ((e.key === 'Delete' || e.key === 'Backspace') && selected.size > 0 && !drawing) {
                e.preventDefault();
                deleteSelected();
                return;
            }
            // Select all, duplicate and the arrow keys mean something else in
            // the rest of the page (select the chat's text, scroll it): leave
            // them alone unless the editor is what the user is working in.
            if (!ownsKeys()) return;
            if (mod && e.key.toLowerCase() === 'a' && editable) {
                e.preventDefault();
                setSelected(new Set(allElementKeys(data)));
                return;
            }
            if (mod && e.key.toLowerCase() === 'd' && editable) {
                e.preventDefault();
                duplicateShift(undefined, e.shiftKey);
                return;
            }
            if (selected.size && editable && !mod && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
                e.preventDefault();
                const step = e.shiftKey ? (settings.gridSize || 10) : Math.max(xRange, yRange) / 100;
                const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
                const dy = e.key === 'ArrowDown' ? -step : e.key === 'ArrowUp' ? step : 0;
                change(moveElements(data, [...selected], dx, dy, settings.moveTogether));
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [readOnly, active, drawing, selected, data, editable, finishDrawing, deleteSelected, duplicateShift, change, settings.gridSize, settings.moveTogether, xRange, yRange, ownsKeys]);

    // Leaving a tool abandons its half-drawn shape; leaving the select tools
    // clears the selection.
    useEffect(() => {
        setDrawing(null);
        setSnapMark(null);
        if (!isSelectTool) setSelected(new Set());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTool]);

    // Indices shift when elements disappear (undo, AI regeneration): drop
    // selections that no longer exist.
    useEffect(() => {
        setSelected(prev => {
            const valid = new Set(allElementKeys(data));
            const next = new Set([...prev].filter(k => valid.has(k)));
            return next.size === prev.size ? prev : next;
        });
    }, [data]);

    // Picking a colour or width in the toolbar restyles what is selected, with
    // the select tools only. A drawing tool keeps the shape it just drew
    // selected (for the selection bar), and picking red there is choosing the
    // colour of the next shape (S after D), not recolouring the last one.
    const prevStyle = useRef({ activeColor, strokeWidth });
    useEffect(() => {
        const prev = prevStyle.current;
        prevStyle.current = { activeColor, strokeWidth };
        if (!editable || !isSelectTool || selected.size === 0) return;
        const colorChanged = prev.activeColor !== activeColor;
        const widthChanged = prev.strokeWidth !== strokeWidth;
        if (!colorChanged && !widthChanged) return;
        const d = cloneData(data);
        for (const key of selected) {
            const { type, index } = parseKey(key);
            if (type === 'curve' && d.curves[index]) {
                if (colorChanged) d.curves[index].color = activeColor;
                if (widthChanged) d.curves[index].width = strokeWidth;
            } else if (type === 'arrow' && d.arrows?.[index]) {
                if (colorChanged) d.arrows[index].color = activeColor;
                if (widthChanged) d.arrows[index].width = strokeWidth;
            } else if (colorChanged && type === 'annotation' && d.annotatedPoints[index]) d.annotatedPoints[index].color = activeColor;
            else if (colorChanged && type === 'textLabel' && d.textLabels?.[index]) d.textLabels[index].color = activeColor;
            else if (colorChanged && type === 'region' && d.shadedRegions[index]) d.shadedRegions[index].color = toFillColor(activeColor, 0.3);
        }
        change(d);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeColor, strokeWidth]);

    // ----- Rendering helpers ---------------------------------------------------
    const gridLines = useMemo(() => {
        if (!settings.showGrid) return null;
        const lines = [];
        const step = settings.gridSize || 10;
        const xStart = Math.ceil(data.xAxis.min / step) * step;
        const yStart = Math.ceil(data.yAxis.min / step) * step;
        for (let x = xStart, k = 0; x <= data.xAxis.max + 1e-9 && k < 500; x += step, k++) {
            lines.push(<line key={`gx-${k}`} x1={mapX(x)} y1={mapY(data.yAxis.min)} x2={mapX(x)} y2={mapY(data.yAxis.max)} stroke="#e5e7eb" strokeWidth="0.5" />);
        }
        for (let y = yStart, k = 0; y <= data.yAxis.max + 1e-9 && k < 500; y += step, k++) {
            lines.push(<line key={`gy-${k}`} x1={mapX(data.xAxis.min)} y1={mapY(y)} x2={mapX(data.xAxis.max)} y2={mapY(y)} stroke="#e5e7eb" strokeWidth="0.5" />);
        }
        return lines;
    }, [settings.showGrid, settings.gridSize, data.xAxis, data.yAxis, mapX, mapY]);

    const interactive = editable && (isSelectTool || activeTool === 'eraser');
    const hoverStroke = activeTool === 'eraser' ? 'rgba(239, 68, 68, 0.45)' : 'rgba(59, 130, 246, 0.3)';
    const showHover = (key: string) => editable && hovered === key && (isSelectTool || activeTool === 'eraser') && !drag;

    // Handles for the vertices of selected elements, merged where they coincide.
    const handleGroups = useMemo(() => {
        if (!editable || !isSelectTool || selected.size === 0) return [];
        const groups = new Map<string, { p: Point; refs: VertexRef[]; control: boolean }>();
        for (const key of selected) {
            const { type, index } = parseKey(key);
            if (type === 'textLabel') continue;
            if (type === 'curve' && data.curves[index]?.locked) continue;
            if (type === 'region' && (data.shadedRegions[index]?.points.length ?? 0) > 16) continue; // traced fills: move whole
            for (const v of elementVertices(data, key)) {
                const control = v.ref.kind === 'curve' && isControlPoint(data.curves[v.ref.i], v.ref.pi);
                const px = toPx(v.p);
                const gk = `${Math.round(px.x * 2)},${Math.round(px.y * 2)}${control ? 'c' : ''}`;
                const g = groups.get(gk);
                if (g) g.refs.push(v.ref);
                else groups.set(gk, { p: v.p, refs: [v.ref], control });
            }
        }
        return [...groups.entries()];
    }, [editable, isSelectTool, selected, data, toPx]);

    const selectedArrows = [...selected].map(parseKey).filter(k => k.type === 'arrow' && arrows[k.index]).map(k => k.index);

    // ----- Header hint ------------------------------------------------------------
    const hint = (() => {
        if (readOnly || !editable) return null;
        if (notice) return notice;
        if (drawing?.tool === 'fill') return `Outline: ${drawing.points.length} point${drawing.points.length === 1 ? '' : 's'}. Click the first point, double-click or press Enter to shade.`;
        if (drawing && (drawing.tool === 'line' || drawing.tool === 'curve') && drawing.mode === 'click') return `${drawing.points.length} point${drawing.points.length === 1 ? '' : 's'}. Click to add more, double-click or Enter to finish, Esc to cancel.`;
        switch (activeTool) {
            case 'line': return 'Drag to draw a line, or click point by point for a kinked line. Shift keeps it level, upright or at 45 degrees.';
            case 'curve': return 'Drag to sketch a curve, or click the points it should pass through, then press Enter.';
            case 'arrow': return 'Drag to draw an arrow. Tip: select a curve and press Ctrl+D to shift a copy with an arrow.';
            case 'point': return 'Click to mark a point. It snaps to intersections and labels the axes.';
            case 'fill': return 'Click inside an area to shade it, or click points along the lines to outline a shape.';
            case 'label': return 'Click to add a text label.';
            case 'eraser': return 'Click or drag across elements to delete them.';
            case 'select': return 'Click to select, drag to move, drag on empty space to select several. Double-click a line to add a point, a point to remove it.';
            case 'boxSelect': return 'Drag a box around the elements to select.';
            case 'pan': return 'Drag to move the view. Ctrl+scroll zooms.';
            default: return null;
        }
    })();

    const finishable = drawing && (((drawing.tool === 'line' || drawing.tool === 'curve') && drawing.mode === 'click' && drawing.points.length >= 2) || (drawing.tool === 'fill' && drawing.points.length >= 3));

    const bar = selected.size > 0 && !drawing ? (
        <SelectionPanel
            data={data}
            selected={[...selected]}
            palette={palette}
            onChange={d => change(d)}
            onDelete={deleteSelected}
            onClear={() => setSelected(new Set())}
            onDuplicateShift={dir => duplicateShift(dir)}
            showTooltip={(el, text) => showTooltip(el, text)}
            hideTooltip={hideTooltip}
        />
    ) : hint && (
        <div className="flex items-center gap-2 min-w-0 px-1">
            <span className="text-xs text-gray-500 truncate" title={hint}>{hint}</span>
            {finishable && (
                <button
                    onClick={() => finishDrawing()}
                    className="shrink-0 text-xs px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold"
                >
                    Finish
                </button>
            )}
            {drawing && (drawing.tool === 'fill' || ((drawing.tool === 'line' || drawing.tool === 'curve') && drawing.mode === 'click')) && (
                <button onClick={() => setDrawing(null)} className="shrink-0 text-xs px-2 py-0.5 text-gray-600 hover:bg-gray-200 rounded">
                    Cancel
                </button>
            )}
        </div>
    );

    // ----- Previews -------------------------------------------------------------
    const preview = (() => {
        if (!drawing) return null;
        if (drawing.tool === 'line' || drawing.tool === 'curve') {
            const pts = [...drawing.points];
            if (drawing.mode === 'drag' && drawing.tool === 'curve' && drawing.path.length > 1) {
                return <polyline points={drawing.path.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={activeColor} strokeWidth={strokeWidth} strokeDasharray="4,4" strokeLinecap="round" strokeLinejoin="round" />;
            }
            if (!pts.length || pxDist(pts[pts.length - 1], drawing.cursor) > 1) pts.push(drawing.cursor);
            if (pts.length < 2) return null;
            return (
                <g>
                    <path d={curvePathD(drawing.tool === 'curve' ? 'spline' : 'linear', pts.map(toPx))} fill="none" stroke={activeColor} strokeWidth={strokeWidth} strokeDasharray="4,4" strokeLinecap="round" />
                    {drawing.points.map((p, i) => <circle key={i} cx={mapX(p.x)} cy={mapY(p.y)} r={3.5} fill="white" stroke={activeColor} strokeWidth={1.5} />)}
                </g>
            );
        }
        if (drawing.tool === 'arrow') {
            if (pxDist(drawing.from, drawing.cursor) < 2) return null;
            const g = arrowGeometry(toPx(drawing.from), toPx(drawing.cursor), { width: 1.5 });
            return (
                <g opacity={0.7}>
                    <path d={g.shaftD} fill="none" stroke={activeColor} strokeWidth={1.5} />
                    {g.heads.map((h, i) => <polygon key={i} points={h} fill={activeColor} />)}
                </g>
            );
        }
        const pts = [...drawing.points, ...(drawing.cursor ? [drawing.cursor] : [])];
        return (
            <g>
                {pts.length >= 2 && (
                    <path d={`M ${pts.map(p => `${mapX(p.x)},${mapY(p.y)}`).join(' L ')} Z`} fill={toFillColor(activeColor, 0.2)} stroke={activeColor} strokeWidth={1} strokeDasharray="4,4" />
                )}
                {drawing.points.map((p, i) => <circle key={i} cx={mapX(p.x)} cy={mapY(p.y)} r={4} fill={i === 0 ? '#22c55e' : activeColor} stroke="white" strokeWidth={2} />)}
            </g>
        );
    })();

    const snapMarker = (() => {
        if (!snapMark || !editable) return null;
        const { x, y } = toPx(snapMark.p);
        const color = '#f97316';
        return (
            <g className="pointer-events-none">
                {snapMark.guideX !== undefined && <line x1={mapX(snapMark.guideX)} y1={plot.y0} x2={mapX(snapMark.guideX)} y2={plot.y1} stroke={color} strokeWidth={0.75} strokeDasharray="3,3" />}
                {snapMark.guideY !== undefined && <line x1={plot.x0} y1={mapY(snapMark.guideY)} x2={plot.x1} y2={mapY(snapMark.guideY)} stroke={color} strokeWidth={0.75} strokeDasharray="3,3" />}
                {(snapMark.kind === 'vertex' || snapMark.kind === 'intersection') && <circle cx={x} cy={y} r={7} fill="none" stroke={color} strokeWidth={2} />}
                {snapMark.kind === 'intersection' && <path d={`M ${x - 4} ${y - 4} L ${x + 4} ${y + 4} M ${x - 4} ${y + 4} L ${x + 4} ${y - 4}`} stroke={color} strokeWidth={1.5} />}
                {snapMark.kind === 'curve' && <rect x={x - 4} y={y - 4} width={8} height={8} transform={`rotate(45 ${x} ${y})`} fill="none" stroke={color} strokeWidth={1.75} />}
                {(snapMark.kind === 'axis' || snapMark.kind === 'grid' || snapMark.kind === 'align') && <circle cx={x} cy={y} r={3} fill={color} />}
            </g>
        );
    })();

    return (
        <>
            {active && barEl && editable && createPortal(bar, barEl)}
            <g transform={offset.x || offset.y ? `translate(${offset.x}, ${offset.y})` : undefined}>
                    <defs>
                        <marker id={`${clipId}-axis-head`} markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                            <polygon points="0 0, 10 3.5, 0 7" fill="#374151" />
                        </marker>
                        <clipPath id={clipId}>
                            <rect x={PADDING} y={PADDING} width={width - 2 * PADDING} height={height - 2 * PADDING} />
                        </clipPath>
                    </defs>

                        {gridLines}

                        {/* Shaded regions */}
                        {data.shadedRegions.map((region, i) => {
                            const key = elemKey('region', i);
                            const pts = (region.points ?? []).map(toPx);
                            if (pts.length < 3) return null;
                            const d = `M ${pts.map(p => `${p.x},${p.y}`).join(' L ')} Z`;
                            const c = region.label ? (region.labelPoint ? toPx(region.labelPoint) : polygonCentroid(pts)) : null;
                            return (
                                <g key={region.id || key}>
                                    <path
                                        d={d}
                                        fill={region.color}
                                        stroke="none"
                                        style={{ cursor: interactive ? 'pointer' : undefined }}
                                        onMouseDown={(e) => handleElementMouseDown(e, key)}
                                        onMouseEnter={(e) => handleElementEnter(e, key)}
                                        onMouseLeave={() => setHovered(null)}
                                        onDoubleClick={(e) => { if (isSelectTool) { e.stopPropagation(); handleLabelEdit('region', i); } }}
                                    />
                                    {(isSelected(key) || showHover(key)) && (
                                        <path data-noexport="" d={d} fill="none" stroke={showHover(key) ? hoverStroke : 'rgba(59, 130, 246, 0.6)'} strokeWidth={2} strokeDasharray="6,3" className="pointer-events-none" />
                                    )}
                                    {c && (
                                        <FormattedText
                                            x={c.x}
                                            y={c.y}
                                            text={region.label}
                                            dominantBaseline="central"
                                            className={`font-semibold ${!readOnly && onLabelEdit ? 'hover:fill-blue-600' : ''}`}
                                            style={{ fontSize: region.fontSize || 12, cursor: editable && isSelectTool ? 'move' : undefined }}
                                            fill="#374151"
                                            onMouseDown={editable && isSelectTool ? (e: React.MouseEvent) => {
                                                if (e.button !== 0) return;
                                                e.stopPropagation();
                                                e.preventDefault();
                                                setSelected(new Set([key]));
                                                setDrag({ kind: 'regionLabel', i, startData: data, startPt: pointerData(e), start: region.labelPoint ?? toData(c), moved: false });
                                            } : undefined}
                                            onDoubleClick={!readOnly && onLabelEdit ? (e: React.MouseEvent) => { e.stopPropagation(); handleLabelEdit('region', i); } : undefined}
                                        />
                                    )}
                                </g>
                            );
                        })}

                        {/* Axes */}
                        {showAxes && <g className="axes">
                            <line x1={PADDING} y1={axisYpx} x2={width - PADDING} y2={axisYpx} stroke="#374151" strokeWidth="2" markerEnd={`url(#${clipId}-axis-head)`} />
                            <FormattedText
                                x={width - PADDING}
                                y={axisYpx === plot.y1 ? height - PADDING + 35 : axisYpx + 20}
                                text={data.xAxis.label}
                                textAnchor="end"
                                className={`text-sm font-semibold fill-gray-700 ${!readOnly && onLabelEdit ? 'hover:fill-blue-600' : ''}`}
                                onDoubleClick={!readOnly && onLabelEdit ? (e: React.MouseEvent) => { e.stopPropagation(); handleLabelEdit('axisX', -1); } : undefined}
                            />
                            <line x1={axisXpx} y1={height - PADDING} x2={axisXpx} y2={PADDING} stroke="#374151" strokeWidth="2" markerEnd={`url(#${clipId}-axis-head)`} />
                            {(axisYpx !== plot.y1 || axisXpx !== plot.x0) && (
                                <text x={axisXpx - 6} y={axisYpx + 6} textAnchor="end" dominantBaseline="hanging" fill="#374151" fontSize={13} style={{ pointerEvents: 'none' }}>0</text>
                            )}
                            <FormattedText
                                x={axisXpx - 8}
                                y={PADDING - 16}
                                text={data.yAxis.label}
                                textAnchor="start"
                                className={`text-sm font-semibold fill-gray-700 ${!readOnly && onLabelEdit ? 'hover:fill-blue-600' : ''}`}
                                onDoubleClick={!readOnly && onLabelEdit ? (e: React.MouseEvent) => { e.stopPropagation(); handleLabelEdit('axisY', -1); } : undefined}
                            />
                        </g>}

                        {/* Curves, clipped to the plot area */}
                        <g clipPath={`url(#${clipId})`}>
                            {data.curves.map((curve, i) => {
                                const key = elemKey('curve', i);
                                const d = curvePathD(curve.type, (curve.points ?? []).map(toPx));
                                if (!d) return null;
                                const sel = isSelected(key);
                                return (
                                    <g key={curve.id || key}>
                                        {sel && curve.type === 'bezier' && curve.points.length === 4 && (
                                            <g data-noexport="" className="pointer-events-none">
                                                <line x1={mapX(curve.points[0].x)} y1={mapY(curve.points[0].y)} x2={mapX(curve.points[1].x)} y2={mapY(curve.points[1].y)} stroke="#94a3b8" strokeWidth="1" strokeDasharray="4,4" />
                                                <line x1={mapX(curve.points[3].x)} y1={mapY(curve.points[3].y)} x2={mapX(curve.points[2].x)} y2={mapY(curve.points[2].y)} stroke="#94a3b8" strokeWidth="1" strokeDasharray="4,4" />
                                            </g>
                                        )}
                                        {sel && curve.type === 'bezier' && curve.points.length === 3 && (
                                            <polyline data-noexport="" className="pointer-events-none" points={curve.points.map(p => `${mapX(p.x)},${mapY(p.y)}`).join(' ')} fill="none" stroke="#94a3b8" strokeWidth="1" strokeDasharray="4,4" />
                                        )}
                                        {(sel || showHover(key)) && (
                                            <path data-noexport="" d={d} fill="none" stroke={showHover(key) && !sel ? hoverStroke : 'rgba(59, 130, 246, 0.3)'} strokeWidth={curve.width + 8} strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none" />
                                        )}
                                        <path
                                            d={d}
                                            fill="none"
                                            stroke={curve.color}
                                            strokeWidth={curve.width}
                                            strokeDasharray={curve.strokeDasharray}
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="pointer-events-none"
                                        />
                                        {editable && (
                                            <path
                                                data-noexport=""
                                                d={d}
                                                fill="none"
                                                stroke="transparent"
                                                strokeWidth={Math.max(curve.width + 10, 14)}
                                                strokeLinecap="round"
                                                style={{ cursor: interactive ? (isSelectTool ? 'move' : 'pointer') : undefined }}
                                                onMouseDown={(e) => handleElementMouseDown(e, key)}
                                                onMouseEnter={(e) => handleElementEnter(e, key)}
                                                onMouseLeave={() => setHovered(null)}
                                                onDoubleClick={(e) => { if (isSelectTool) { e.stopPropagation(); insertCurveVertex(i, e); } }}
                                            />
                                        )}
                                    </g>
                                );
                            })}
                        </g>

                        {/* Arrows */}
                        {arrows.map((arrow, i) => {
                            if (!arrow?.from || !arrow?.to) return null;
                            const key = elemKey('arrow', i);
                            const color = arrow.color || ARROW_DEFAULT_COLOR;
                            const w = arrow.width ?? ARROW_DEFAULT_WIDTH;
                            const g = arrowGeometry(toPx(arrow.from), toPx(arrow.to), { bend: arrow.bend, width: w, heads: arrow.heads, labelSide: arrow.labelSide, style: arrow.style });
                            const sel = isSelected(key);
                            return (
                                <g key={arrow.id || key}>
                                    {(sel || showHover(key)) && (
                                        <path data-noexport="" d={g.fullD} fill="none" stroke={showHover(key) && !sel ? hoverStroke : 'rgba(59, 130, 246, 0.3)'} strokeWidth={w + 8} strokeLinecap="round" className="pointer-events-none" />
                                    )}
                                    <path d={g.shaftD} fill="none" stroke={color} strokeWidth={w} strokeDasharray={arrow.strokeDasharray} strokeLinecap="butt" />
                                    {g.heads.map((pts, h) => <polygon key={h} points={pts} fill={color} stroke={color} strokeWidth={0.5} strokeLinejoin="round" />)}
                                    {arrow.label && (
                                        <FormattedText
                                            x={g.label.x} y={g.label.y} text={arrow.label}
                                            textAnchor={g.label.anchor} dominantBaseline={g.label.baseline}
                                            fill={color} className="text-[13px] font-semibold"
                                            onDoubleClick={!readOnly && onLabelEdit ? (e: React.MouseEvent) => { e.stopPropagation(); handleLabelEdit('arrow', i); } : undefined}
                                        />
                                    )}
                                    {editable && (
                                        <path
                                            data-noexport=""
                                            d={g.fullD}
                                            fill="none"
                                            stroke="transparent"
                                            strokeWidth={Math.max(w + 10, 14)}
                                            style={{ cursor: interactive ? (isSelectTool ? 'move' : 'pointer') : undefined }}
                                            onMouseDown={(e) => handleElementMouseDown(e, key)}
                                            onMouseEnter={(e) => handleElementEnter(e, key)}
                                            onMouseLeave={() => setHovered(null)}
                                        />
                                    )}
                                </g>
                            );
                        })}

                        {/* Annotated points */}
                        {data.annotatedPoints.map((pt, i) => {
                            const key = elemKey('annotation', i);
                            const cx = mapX(pt.x);
                            const cy = mapY(pt.y);
                            const labelPos = pointLabelPlacement(cx, cy, pt.labelPosition);
                            const sel = isSelected(key);
                            const fontSize = pt.fontSize || 14;
                            return (
                                <g key={`pt-${i}`}>
                                    {(dropLinesOf(pt) === 'both' || dropLinesOf(pt) === 'x') && (
                                        <line x1={cx} y1={cy} x2={cx} y2={axisYpx} stroke="#9ca3af" strokeWidth="1" strokeDasharray="4,4" />
                                    )}
                                    {(dropLinesOf(pt) === 'both' || dropLinesOf(pt) === 'y') && (
                                        <line x1={cx} y1={cy} x2={axisXpx} y2={cy} stroke="#9ca3af" strokeWidth="1" strokeDasharray="4,4" />
                                    )}
                                    {showAxes && pt.xLabel && !axisLabelPos.hidden.has(`x-${i}`) && (
                                        <FormattedText
                                            x={axisLabelPos.x.get(i) ?? cx}
                                            // A point below a mid-plot x axis labels the axis from above.
                                            y={cy > axisYpx + 1 ? axisYpx - 7 : axisYpx + 7}
                                            text={pt.xLabel} textAnchor="middle" dominantBaseline={cy > axisYpx + 1 ? 'auto' : 'hanging'}
                                            fill="#111827" style={{ fontSize }} className="font-semibold"
                                            onDoubleClick={!readOnly && onLabelEdit ? (e: React.MouseEvent) => { e.stopPropagation(); handleLabelEdit('annotationX', i); } : undefined}
                                        />
                                    )}
                                    {showAxes && pt.yLabel && !axisLabelPos.hidden.has(`y-${i}`) && (
                                        <FormattedText
                                            x={cx < axisXpx - 1 ? axisXpx + 8 : axisXpx - 8} y={axisLabelPos.y.get(i) ?? cy} text={pt.yLabel}
                                            textAnchor={cx < axisXpx - 1 ? 'start' : 'end'} dominantBaseline="central"
                                            fill="#111827" style={{ fontSize }} className="font-semibold"
                                            onDoubleClick={!readOnly && onLabelEdit ? (e: React.MouseEvent) => { e.stopPropagation(); handleLabelEdit('annotationY', i); } : undefined}
                                        />
                                    )}
                                    {(sel || showHover(key)) && (
                                        <circle data-noexport="" cx={cx} cy={cy} r="10" fill="none" stroke={showHover(key) && !sel ? hoverStroke : 'rgba(59, 130, 246, 0.5)'} strokeWidth="3" className="pointer-events-none" />
                                    )}
                                    {!pt.hideDot && <circle cx={cx} cy={cy} r="4.5" fill={pt.color || "#111827"} stroke="white" strokeWidth="1.5" className="pointer-events-none" />}
                                    {pt.hideDot && editable && isSelectTool && (
                                        <circle data-noexport="" cx={cx} cy={cy} r="3.5" fill="none" stroke="#9ca3af" strokeWidth="1" strokeDasharray="2,2" className="pointer-events-none" />
                                    )}
                                    <FormattedText
                                        x={labelPos.x}
                                        y={labelPos.y}
                                        text={pt.label}
                                        textAnchor={labelPos.anchor}
                                        dominantBaseline={labelPos.baseline}
                                        className={`font-bold fill-gray-800 ${!readOnly && onLabelEdit ? 'hover:fill-blue-600' : ''}`}
                                        style={{ fontSize }}
                                        onDoubleClick={!readOnly && onLabelEdit ? (e: React.MouseEvent) => { e.stopPropagation(); handleLabelEdit('annotation', i); } : undefined}
                                    />
                                    {editable && (
                                        <circle
                                            data-noexport=""
                                            cx={cx} cy={cy} r="12"
                                            fill="transparent"
                                            style={{ cursor: interactive ? (isSelectTool ? 'move' : 'pointer') : undefined, pointerEvents: interactive ? 'all' : 'none' }}
                                            onMouseDown={(e) => handleElementMouseDown(e, key)}
                                            onMouseEnter={(e) => handleElementEnter(e, key)}
                                            onMouseLeave={() => setHovered(null)}
                                        />
                                    )}
                                </g>
                            );
                        })}

                        {/* Curve labels */}
                        {data.curves.map((curve, i) => {
                            const place = curveLabelPlaces[i];
                            if (!place) return null;
                            const sel = isSelected(elemKey('curve', i));
                            return (
                                <FormattedText
                                    key={`curve-label-${i}`}
                                    x={place.x}
                                    y={place.y}
                                    text={curve.label}
                                    textAnchor={place.anchor}
                                    dominantBaseline={place.baseline}
                                    fill={curve.color}
                                    className="font-bold"
                                    style={{
                                        fontSize: curve.fontSize || 14,
                                        filter: sel ? 'drop-shadow(0 0 2px #3b82f6)' : undefined,
                                        cursor: editable && isSelectTool ? 'move' : undefined,
                                    }}
                                    onMouseDown={editable && isSelectTool ? (e: React.MouseEvent) => {
                                        if (e.button !== 0) return;
                                        e.stopPropagation();
                                        e.preventDefault();
                                        setSelected(new Set([elemKey('curve', i)]));
                                        setDrag({ kind: 'label', i, startData: data, startClient: { x: e.clientX, y: e.clientY }, start: curve.labelOffset ?? { x: 0, y: 0 }, moved: false });
                                    } : undefined}
                                    onDoubleClick={!readOnly && onLabelEdit ? (e: React.MouseEvent) => { e.stopPropagation(); handleLabelEdit('curve', i); } : undefined}
                                />
                            );
                        })}

                        {/* Text labels */}
                        {textLabels.map((label, i) => {
                            const key = elemKey('textLabel', i);
                            return (
                                <FormattedText
                                    key={label.id || key}
                                    x={mapX(label.x)}
                                    y={mapY(label.y)}
                                    text={label.text}
                                    fill={label.color || '#111827'}
                                    dominantBaseline="central"
                                    style={{
                                        fontSize: label.fontSize || 14,
                                        fontWeight: label.fontWeight || 'normal',
                                        filter: isSelected(key) || showHover(key) ? `drop-shadow(0 0 2px ${activeTool === 'eraser' ? '#ef4444' : '#3b82f6'})` : undefined,
                                        cursor: interactive ? (isSelectTool ? 'move' : 'pointer') : undefined,
                                    }}
                                    onDoubleClick={!readOnly && onLabelEdit ? (e: React.MouseEvent) => { e.stopPropagation(); handleLabelEdit('textLabel', i); } : undefined}
                                    onMouseDown={editable ? (e: React.MouseEvent) => handleElementMouseDown(e, key) : undefined}
                                    onMouseEnter={(e: React.MouseEvent) => handleElementEnter(e, key)}
                                    onMouseLeave={() => setHovered(null)}
                                />
                            );
                        })}

                        {/* Drawing previews and snapping feedback */}
                        <g data-noexport="" className="pointer-events-none">
                            {preview}
                            {snapMarker}
                        </g>

                        {/* Vertex handles of selected elements */}
                        <g data-noexport="">
                            {handleGroups.map(([gk, g]) => {
                                const { x: cx, y: cy } = toPx(g.p);
                                const dragging = drag?.kind === 'vertex' && g.refs.some(r => drag.refs.some(dr => dr.kind === r.kind && dr.i === r.i && (!('pi' in dr) || dr.pi === (r as { pi: number }).pi)));
                                const hov = hovered === `handle-${gk}`;
                                const big = hov || dragging;
                                return (
                                    <g key={gk}>
                                        <circle
                                            cx={cx} cy={cy} r={HANDLE_RADIUS * 2}
                                            fill="transparent"
                                            className="cursor-move"
                                            onMouseDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); e.preventDefault(); startVertexDrag(g.refs); }}
                                            onDoubleClick={(e) => { e.stopPropagation(); removeVertex(g.refs); }}
                                            onMouseEnter={() => setHovered(`handle-${gk}`)}
                                            onMouseLeave={() => setHovered(null)}
                                        />
                                        {g.control ? (
                                            <rect x={cx - (big ? 6 : 5)} y={cy - (big ? 6 : 5)} width={big ? 12 : 10} height={big ? 12 : 10} fill={big ? 'rgba(148, 163, 184, 0.6)' : 'rgba(148, 163, 184, 0.3)'} stroke="#64748b" strokeWidth="1.5" className="pointer-events-none" />
                                        ) : (
                                            <circle cx={cx} cy={cy} r={big ? HANDLE_RADIUS + 2 : HANDLE_RADIUS} fill={big ? 'rgba(59, 130, 246, 0.5)' : 'rgba(255, 255, 255, 0.85)'} stroke="#2563eb" strokeWidth="2" className="pointer-events-none" />
                                        )}
                                    </g>
                                );
                            })}
                            {editable && isSelectTool && selectedArrows.map(i => {
                                const a = arrows[i];
                                if (a.style === 'brace') return null;
                                const g = arrowGeometry(toPx(a.from), toPx(a.to), { bend: a.bend, width: a.width, heads: a.heads });
                                const hov = hovered === `bend-${i}` || (drag?.kind === 'bend' && drag.i === i);
                                return (
                                    <g key={`bend-${i}`}>
                                        <circle
                                            cx={g.mid.x} cy={g.mid.y} r={HANDLE_RADIUS * 2} fill="transparent" style={{ cursor: 'grab' }}
                                            onMouseDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); e.preventDefault(); setDrag({ kind: 'bend', i, startData: data, moved: false }); }}
                                            onMouseEnter={() => setHovered(`bend-${i}`)}
                                            onMouseLeave={() => setHovered(null)}
                                        />
                                        <rect x={g.mid.x - 5} y={g.mid.y - 5} width={10} height={10} transform={`rotate(45 ${g.mid.x} ${g.mid.y})`} fill={hov ? 'rgba(59, 130, 246, 0.5)' : 'white'} stroke="#2563eb" strokeWidth="1.5" className="pointer-events-none" />
                                    </g>
                                );
                            })}
                        </g>

                        {drag?.kind === 'box' && (
                            <rect
                                data-noexport=""
                                x={Math.min(mapX(drag.start.x), mapX(drag.current.x))}
                                y={Math.min(mapY(drag.start.y), mapY(drag.current.y))}
                                width={Math.abs(mapX(drag.current.x) - mapX(drag.start.x))}
                                height={Math.abs(mapY(drag.current.y) - mapY(drag.start.y))}
                                fill="rgba(59, 130, 246, 0.1)"
                                stroke="#3b82f6"
                                strokeWidth="1"
                                strokeDasharray="4,4"
                                className="pointer-events-none"
                            />
                        )}
            </g>
        </>
    );
};

type LinkDrag = {
    i: number;
    /** Which end is dragged, or 'line' to slide the whole line along the shared axis. */
    end: 'from' | 'to' | 'line';
    startData: DiagramData;
    startPt: Point;
    /** Vertices sitting on each end, which follow it with "move together". */
    glue: { from: VertexRef[]; to: VertexRef[] };
    moved: boolean;
};

const HeaderButton: React.FC<{
    icon: React.ReactNode; label?: string; tip: string; onClick: () => void; danger?: boolean;
    showTooltip: (el: HTMLElement, text: string) => void; hideTooltip: () => void;
}> = ({ icon, label, tip, onClick, danger, showTooltip, hideTooltip }) => (
    <button
        type="button"
        onClick={onClick}
        aria-label={tip}
        onMouseEnter={(e) => showTooltip(e.currentTarget, tip)}
        onMouseLeave={hideTooltip}
        className={`flex items-center gap-1 h-7 px-2 rounded-md text-xs font-medium border border-transparent ${danger ? 'text-gray-500 hover:text-red-600 hover:bg-red-50' : 'text-gray-600 hover:text-blue-700 hover:bg-blue-50 hover:border-blue-100'}`}
    >
        {icon}
        {label && <span>{label}</span>}
    </button>
);

/**
 * The diagram figure: header, selection bar, canvas and caption. Usually one
 * diagram; with `data.panels` several side by side (or stacked), each drawn
 * and edited by its own PanelCanvas, with dashed panel links between them.
 * Clicking in a panel makes the tools act on it.
 */
const DiagramRenderer: React.FC<DiagramRendererProps> = ({
    data,
    onDataChange,
    width = 600,
    height = 500,
    className = "",
    onDownloadReady,
    readOnly = false,
    activeTool = 'select',
    settings = DEFAULT_SETTINGS,
    activeColor = '#3b82f6',
    strokeWidth = 2,
    zoom = 1,
    onZoomChange,
    pan = NO_PAN,
    onPanChange,
    onLabelEdit,
    palette = DEFAULT_PALETTE,
}) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const uid = `graph-area-clip-${useId().replace(/:/g, '')}`;

    // Whether the last press on the page was in another part of it (the chat,
    // its transcript), not in the editor or on a button (the toolbars).
    const pressedElsewhere = useRef(false);
    useEffect(() => {
        const onDown = (e: MouseEvent) => {
            const t = e.target as Element | null;
            pressedElsewhere.current = !!t && !rootRef.current?.contains(t) && !t.closest?.('button');
        };
        window.addEventListener('mousedown', onDown, true);
        return () => window.removeEventListener('mousedown', onDown, true);
    }, []);
    const ownsKeys = useCallback(() => {
        if (document.querySelector('[aria-modal="true"]')) return false;
        const a = document.activeElement;
        if (a && a !== document.body) return !!rootRef.current?.contains(a) || !!a.closest('button');
        return !pressedElsewhere.current;
    }, []);
    const { showTooltip, hideTooltip } = usePortalTooltip({ delay: 400, placement: 'bottom' });
    const editable = !readOnly && !!onDataChange;
    const isSelectTool = activeTool === 'select' || activeTool === 'boxSelect';

    const layout = useMemo(() => figureLayout(data, width, height), [data, width, height]);
    const n = layout.frames.length;
    const multi = n > 1;
    const views = useMemo(() => layout.frames.map((_, i) => panelData(data, i)), [data, layout]);
    const links = multi ? (data.panelLinks ?? []) : [];

    const dataRef = useRef(data);
    dataRef.current = data;

    const [active, setActive] = useState(0);
    const activeIdx = Math.min(active, n - 1);
    const activeRef = useRef(activeIdx);
    activeRef.current = activeIdx;
    const handlers = useRef<(PanelHandlers | undefined)[]>([]);
    handlers.current.length = n; // panels that went away stop receiving events
    const hoverPanel = useRef(-1);
    const [barEl, setBarEl] = useState<HTMLDivElement | null>(null);
    const [selectedLink, setSelectedLink] = useState<number | null>(null);
    const [hoveredLink, setHoveredLink] = useState<number | null>(null);
    const [linkDrag, setLinkDrag] = useState<LinkDrag | null>(null);
    const linkSel = selectedLink !== null && links[selectedLink] ? selectedLink : null;

    useEffect(() => {
        if (!multi && active !== 0) setActive(0);
    }, [multi, active]);

    // ----- Changes from a panel -------------------------------------------------
    /** The figure this editor last sent out, or last received. */
    const ownData = useRef(data);
    const emit = useCallback((d: DiagramData, options?: DataChangeOptions) => {
        ownData.current = d;
        onDataChange?.(d, options);
    }, [onDataChange]);

    /**
     * The figure as it was when the current drag in a panel began (its first
     * transient change), and the last frame the drag produced. A gesture whose
     * last frame is no longer the current figure (undo, a remote update, a
     * drag that ended without its final change) is over.
     */
    const gestureStart = useRef<{ i: number; data: DiagramData; last: DiagramData } | null>(null);
    const panelChange = useCallback((i: number, pd: DiagramData, options?: DataChangeOptions) => {
        const cur = dataRef.current;
        let next = withPanel(cur, i, pd);
        let g = gestureStart.current;
        if (g && (g.i !== i || g.last !== cur)) g = null;
        if (!g && options?.transient) g = { i, data: cur, last: cur };
        if (settings.moveTogether) {
            // Links follow the vertices they sat on when the drag began.
            // Comparing frame to frame instead let a dragged vertex that
            // merely passed over a link end (snapping onto E on the way)
            // pick the link up and carry it off.
            const base = g ? g.data : cur;
            if (base.panelLinks?.length) next = carryLinks({ ...next, panelLinks: base.panelLinks }, i, panelData(base, i), pd);
        }
        gestureStart.current = g && options?.transient ? { ...g, last: next } : null;
        dataRef.current = next;
        emit(next, options);
    }, [emit, settings.moveTogether]);

    // A figure that is not the one we last sent came from outside: undo or
    // redo, a cloud pull, an AI edit. Drags in progress (a panel's, a link's)
    // rebuild every frame from the figure at their start, so the next move
    // would quietly put the old figure back and commit it: drop them.
    useEffect(() => {
        if (data === ownData.current) return;
        ownData.current = data;
        gestureStart.current = null;
        handlers.current.forEach(h => h?.abortDrag());
        setLinkDrag(null);
    }, [data]);
    const panelCallbacks = useMemo(
        () => Array.from({ length: n }, (_, i) => (pd: DiagramData, o?: DataChangeOptions) => panelChange(i, pd, o)),
        [n, panelChange],
    );
    const labelCallbacks = useMemo(
        () => Array.from({ length: n }, (_, i) => (type: string, idx: number, value: string) => onLabelEdit?.(type, idx, value, i)),
        [n, onLabelEdit],
    );

    // ----- Pointer routing ---------------------------------------------------------
    /** Pointer position in figure units (pan removed). */
    const figurePoint = (e: { clientX: number; clientY: number }): Point => {
        const svg = svgRef.current;
        const ctm = svg?.getScreenCTM();
        if (!svg || !ctm) return { x: 0, y: 0 };
        const pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const p = pt.matrixTransform(ctm.inverse());
        return { x: p.x - pan.x, y: p.y - pan.y };
    };

    const activate = (i: number) => {
        if (i < 0 || i >= n || i === activeRef.current) return;
        activeRef.current = i;
        setActive(i);
    };

    // The active panel's selection bar / hint is portalled into the bar row
    // above the canvas, but React still bubbles (and captures) its events
    // through the svg and the canvas container. A press or a move there is not
    // a press or a move on the diagram: the point would be the bar's screen
    // position clamped to the top of the plot (pressing Finish added a vertex
    // there, a colour swatch above another panel switched panels).
    const onSvg = (e: React.SyntheticEvent) => !!svgRef.current?.contains(e.target as Node);
    const onCanvas = (e: React.SyntheticEvent) => !!containerRef.current?.contains(e.target as Node);

    const onSvgMouseDownCapture = (e: React.MouseEvent) => {
        if (!onSvg(e)) return;
        // Element presses call preventDefault, which also stops the browser
        // moving focus: take it explicitly, so a field focused before (the
        // chat box) lets go and the keyboard shortcuts know the editor is in use.
        containerRef.current?.focus({ preventScroll: true });
        if (!multi) return;
        if (linkSel !== null) setSelectedLink(null); // a link's own handler selects it again
        activate(panelAt(layout, figurePoint(e)));
    };
    const onSvgMouseDown = (e: React.MouseEvent) => {
        if (!onSvg(e)) return;
        const i = activeRef.current;
        // A press in a panel's title band (picking the panel, double-clicking
        // its title to rename it) is not meant for a drawing tool: it would
        // add a point, a label or a fill at the top edge of the plot.
        if (multi && e.button === 0 && activeTool !== 'pan' && !isSelectTool) {
            const f = layout.frames[i];
            if (f && figurePoint(e).y < f.y) return;
        }
        handlers.current[i]?.down(e);
    };

    const onMouseMove = (e: React.MouseEvent) => {
        if (linkDrag) { moveLinkDrag(e); return; }
        if (!onCanvas(e)) return;
        let target = activeRef.current;
        if (multi && !handlers.current[target]?.busy()) {
            const i = panelAt(layout, figurePoint(e));
            if (i >= 0) target = i;
        }
        if (hoverPanel.current !== target) handlers.current[hoverPanel.current]?.clearHover();
        hoverPanel.current = target;
        handlers.current[target]?.move(e);
    };
    // Not filtered like the others: a release only ends a gesture already in
    // progress (a drag or a drag-drawn shape), and ending it is right even
    // when the pointer is over the bar by then.
    const onMouseUp = (e: React.MouseEvent) => {
        if (linkDrag) { endLinkDrag(); return; }
        handlers.current[activeRef.current]?.up(e);
    };
    const onMouseLeave = (e: React.MouseEvent) => {
        if (linkDrag) endLinkDrag();
        handlers.current.forEach(h => h?.leave(e));
    };

    // ----- Panels ------------------------------------------------------------------
    const clearAllSelections = () => handlers.current.forEach(h => h?.clearSelection());

    // Panels are keyed by position, so after a panel is added or removed (the
    // header buttons, undo, a remote update) the same canvas may show another
    // panel's content: removing panel 1 moves panel 2 into its slot, still
    // active. Its half-drawn shape or drag, in the old panel's coordinates,
    // must not carry over and be finished into the wrong panel.
    const panelCount = useRef(n);
    useEffect(() => {
        if (panelCount.current === n) return;
        panelCount.current = n;
        handlers.current.forEach(h => h?.reset());
        setLinkDrag(null);
    }, [n]);

    const addSidePanel = () => {
        if (!onDataChange) return;
        const next = addPanel(data);
        onDataChange(next);
        clearAllSelections();
        activeRef.current = next.panels!.length;
        setActive(next.panels!.length);
    };
    const removeActivePanel = () => {
        if (!onDataChange || !multi) return;
        clearAllSelections();
        setSelectedLink(null);
        onDataChange(removePanel(data, activeIdx));
        const left = Math.max(0, activeIdx - 1);
        activeRef.current = left;
        setActive(left);
    };
    const toggleLayout = () => {
        if (!onDataChange) return;
        const column = data.panelLayout !== 'column';
        const next: DiagramData = { ...data, panelLayout: column ? 'column' : 'row' };
        if (!column) delete next.panelLayout;
        // Links share y side by side and x when stacked: re-level them.
        next.panelLinks = data.panelLinks?.map(l => alignLink(next, l, 'from'));
        if (!next.panelLinks) delete next.panelLinks;
        onDataChange(next);
    };
    const addLink = () => {
        if (!onDataChange || !multi) return;
        const a = activeIdx, b = activeIdx + 1 < n ? activeIdx + 1 : activeIdx - 1;
        const [from, to] = a < b ? [a, b] : [b, a];
        const link = defaultLink(data, from, to);
        const next = { ...data, panelLinks: [...(data.panelLinks ?? []), link] };
        onDataChange(next);
        clearAllSelections();
        setSelectedLink(next.panelLinks.length - 1);
    };
    const deleteLink = useCallback((i: number) => {
        const cur = dataRef.current;
        if (!onDataChange || !cur.panelLinks?.[i]) return;
        const rest = cur.panelLinks.filter((_, k) => k !== i);
        const next = { ...cur, panelLinks: rest };
        if (!rest.length) delete (next as Partial<DiagramData>).panelLinks;
        onDataChange(next);
        setSelectedLink(null);
        setHoveredLink(null);
    }, [onDataChange]);

    const editPanelTitle = (i: number) => {
        if (readOnly || !onLabelEdit) return;
        onLabelEdit('panelTitle', i, panelTitleOf(data, i), i);
    };

    // ----- Links -------------------------------------------------------------------
    /** Data coordinates in panel i of a figure point, kept inside its axes. */
    const panelPoint = (d: DiagramData, i: number, fp: Point): Point => {
        const s = panelScale(d, layout, i);
        const pd = panelData(d, i);
        const xr = (pd.xAxis.max - pd.xAxis.min) || 1, yr = (pd.yAxis.max - pd.yAxis.min) || 1;
        const x = pd.xAxis.min + ((fp.x - s.frame.x - s.plot.x0) / (s.plot.x1 - s.plot.x0)) * xr;
        const y = pd.yAxis.min + ((s.plot.y1 - (fp.y - s.frame.y)) / (s.plot.y1 - s.plot.y0)) * yr;
        return {
            x: Math.max(pd.xAxis.min, Math.min(pd.xAxis.max, x)),
            y: Math.max(pd.yAxis.min, Math.min(pd.yAxis.max, y)),
        };
    };

    /**
     * Snap a dragged link end: onto a point of its panel, else its shared
     * value onto a point in either linked panel (the equilibrium price) and
     * its free value onto the axis, else the grid.
     */
    const snapLinkEnd = (d: DiagramData, link: { from: { panel: number }; to: { panel: number } }, panel: number, p: Point, alt: boolean): Point => {
        if (alt) return p;
        const axis = sharedAxis(d);
        const s = panelScale(d, layout, panel);
        const px = (q: Point) => ({ x: s.mapX(q.x), y: s.mapY(q.y) });
        const here = px(p);
        const pd = panelData(d, panel);
        const pts = (i: number) => allVertices(panelData(d, i)).map(v => v.p);
        if (settings.snapToPoints) {
            let best: Point | null = null, bestD = 10;
            for (const q of pts(panel)) {
                const qq = px(q);
                const dd = Math.hypot(qq.x - here.x, qq.y - here.y);
                if (dd < bestD) { bestD = dd; best = q; }
            }
            if (best) return { ...best };
        }
        const out = { ...p };
        // The shared value: level with a point in either panel.
        let shared: number | null = null, sharedD = 7;
        if (settings.snapToPoints) {
            for (const i of [link.from.panel, link.to.panel]) {
                const si = panelScale(d, layout, i);
                for (const q of pts(i)) {
                    const dd = axis === 'y' ? Math.abs(si.mapY(q.y) - si.mapY(p.y)) : Math.abs(si.mapX(q.x) - si.mapX(p.x));
                    if (dd < sharedD) { sharedD = dd; shared = q[axis]; }
                }
            }
        }
        const grid = (v: number) => { const g = settings.gridSize || 10; return Math.round(v / g) * g; };
        if (shared !== null) out[axis] = shared;
        else if (settings.snapToGrid) out[axis] = grid(out[axis]);
        // The free value: onto the axis line, else the grid.
        const free = axis === 'y' ? 'x' : 'y';
        const origin = free === 'x'
            ? (pd.xAxis.min < 0 && pd.xAxis.max > 0 ? 0 : pd.xAxis.min)
            : (pd.yAxis.min < 0 && pd.yAxis.max > 0 ? 0 : pd.yAxis.min);
        const nearAxis = free === 'x' ? Math.abs(here.x - s.axisXpx) < 10 : Math.abs(here.y - s.axisYpx) < 10;
        if (nearAxis) out[free] = origin;
        else if (settings.snapToGrid) out[free] = grid(out[free]);
        return out;
    };

    const startLinkDrag = (e: React.MouseEvent, i: number, end: LinkDrag['end']) => {
        const l = data.panelLinks?.[i];
        if (!l) return;
        const glue = settings.moveTogether
            ? { from: verticesAtLinkEnd(data, l.from), to: verticesAtLinkEnd(data, l.to) }
            : { from: [], to: [] };
        setLinkDrag({ i, end, startData: data, startPt: figurePoint(e), glue, moved: false });
    };

    const moveLinkDrag = (e: React.MouseEvent) => {
        if (!linkDrag || !onDataChange) return;
        const d0 = linkDrag.startData;
        const l0 = d0.panelLinks?.[linkDrag.i];
        if (!l0) return;
        const fp = figurePoint(e);
        const axis = sharedAxis(d0);
        let link = l0;
        if (linkDrag.end === 'line') {
            const p0 = panelPoint(d0, l0.from.panel, linkDrag.startPt);
            const p1 = panelPoint(d0, l0.from.panel, fp);
            const target = { ...l0.from, [axis]: l0.from[axis] + p1[axis] - p0[axis] };
            const snapped = snapLinkEnd(d0, l0, l0.from.panel, { x: target.x, y: target.y }, e.altKey);
            const v = e.altKey ? target[axis] : snapped[axis];
            link = { ...l0, from: { ...l0.from, [axis]: v }, to: { ...l0.to, [axis]: v } };
        } else {
            const end = linkDrag.end;
            const p = snapLinkEnd(d0, l0, l0[end].panel, panelPoint(d0, l0[end].panel, fp), e.altKey);
            link = alignLink(d0, { ...l0, [end]: { ...l0[end], x: p.x, y: p.y } }, end);
        }
        let next: DiagramData = { ...d0, panelLinks: d0.panelLinks!.map((l, k) => (k === linkDrag.i ? link : l)) };
        next = moveVerticesTo(next, link.from.panel, linkDrag.glue.from, link.from);
        next = moveVerticesTo(next, link.to.panel, linkDrag.glue.to, link.to);
        dataRef.current = next;
        emit(next, { transient: true });
        if (!linkDrag.moved) setLinkDrag({ ...linkDrag, moved: true });
    };

    const endLinkDrag = () => {
        if (linkDrag?.moved) emit(dataRef.current); // one undo step
        setLinkDrag(null);
    };

    const linkMouseDown = (e: React.MouseEvent, i: number, end: LinkDrag['end']) => {
        if (e.button !== 0 || !editable) return;
        if (activeTool === 'eraser') {
            e.stopPropagation();
            e.preventDefault();
            deleteLink(i);
            return;
        }
        if (!isSelectTool) return; // drawing tools draw over the link
        e.stopPropagation();
        e.preventDefault();
        clearAllSelections();
        setSelectedLink(i);
        startLinkDrag(e, i, end);
    };

    // Delete / Escape for a selected link.
    useEffect(() => {
        if (readOnly || linkSel === null) return;
        const onKey = (e: KeyboardEvent) => {
            if (isTypingTarget(e.target)) return;
            if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteLink(linkSel); }
            else if (e.key === 'Escape') setSelectedLink(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [readOnly, linkSel, deleteLink]);

    useEffect(() => {
        if (!isSelectTool) setSelectedLink(null);
    }, [isSelectTool]);

    // ----- Export ------------------------------------------------------------------
    // Serialise a clean copy of the SVG: no handles, hover or selection marks,
    // no pan offset or zoom, and text styles inlined (they come from CSS
    // classes that a standalone SVG file would not have).
    useEffect(() => {
        if (!onDownloadReady) return;
        const timer = window.setTimeout(() => {
            const svg = svgRef.current;
            if (!svg) return;
            const clone = svg.cloneNode(true) as SVGSVGElement;
            const srcTexts = svg.querySelectorAll('text');
            const dstTexts = clone.querySelectorAll('text');
            srcTexts.forEach((t, i) => {
                const cs = getComputedStyle(t);
                const dst = dstTexts[i];
                if (!dst) return;
                dst.setAttribute('font-size', cs.fontSize);
                dst.setAttribute('font-weight', cs.fontWeight);
                dst.setAttribute('font-family', cs.fontFamily);
                if (!dst.getAttribute('fill')) dst.setAttribute('fill', cs.fill);
                dst.removeAttribute('class');
                dst.style.cursor = '';
                dst.style.pointerEvents = '';
            });
            clone.querySelectorAll('[data-noexport]').forEach(el => el.remove());
            clone.querySelector('[data-pan]')?.removeAttribute('transform');
            clone.removeAttribute('style');
            clone.removeAttribute('class');
            clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            const svgData = new XMLSerializer().serializeToString(clone);
            const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
            onDownloadReady(URL.createObjectURL(blob));
        }, 250);
        return () => window.clearTimeout(timer);
    }, [data, settings.showGrid, onDownloadReady]);

    // Ctrl+scroll zoom
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        const handleWheel = (e: WheelEvent) => {
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                e.stopPropagation();
                const delta = e.deltaY > 0 ? -0.1 : 0.1;
                onZoomChange?.(Math.max(0.3, Math.min(3, Math.round((zoom + delta) * 10) / 10)));
            }
        };
        container.addEventListener('wheel', handleWheel, { passive: false });
        return () => container.removeEventListener('wheel', handleWheel);
    }, [zoom, onZoomChange]);

    const getCursor = () => {
        switch (activeTool) {
            case 'line': case 'curve': case 'arrow': case 'fill': case 'point': case 'boxSelect': return 'crosshair';
            case 'eraser': return 'pointer';
            case 'pan': return 'grab';
            case 'label': return 'text';
            default: return 'default';
        }
    };

    const linkInteractive = editable && (isSelectTool || activeTool === 'eraser');
    const iconCls = 'w-3.5 h-3.5';
    const tip = { showTooltip: (el: HTMLElement, text: string) => showTooltip(el, text), hideTooltip };

    return (
        <div ref={rootRef} className={`bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col ${className}`}>
            <div className="p-3 border-b border-gray-100 bg-gray-50 flex justify-between items-center gap-3 shrink-0" style={{ height: '50px' }}>
                <h2
                    className={`text-lg font-bold text-gray-800 truncate min-w-0 ${!readOnly && onLabelEdit ? 'cursor-pointer hover:text-blue-600 select-none' : ''}`}
                    onDoubleClick={() => { if (!readOnly && onLabelEdit) onLabelEdit('title', -1, data.title); }}
                    onMouseEnter={(e) => { if (!readOnly && onLabelEdit) showTooltip(e.currentTarget, 'Double-click to edit title'); }}
                    onMouseLeave={hideTooltip}
                >
                    {data.title}
                </h2>
                {editable && (
                    <div className="flex items-center gap-0.5 shrink-0">
                        {!multi ? (
                            <HeaderButton icon={<Columns2 className={iconCls} />} label="Add panel" tip="Add a second diagram beside this one, e.g. the firm next to its market" onClick={addSidePanel} {...tip} />
                        ) : (
                            <>
                                <span className="text-xs text-gray-400 mr-1 whitespace-nowrap">Panel {activeIdx + 1} of {n}</span>
                                {n < MAX_PANELS && <HeaderButton icon={<Plus className={iconCls} />} tip="Add another panel" onClick={addSidePanel} {...tip} />}
                                <HeaderButton icon={<Link2 className={iconCls} />} label="Link" tip={layout.column ? 'Add a dashed line carrying a value (e.g. Q) from one panel to the other' : 'Add a dashed line carrying a value (e.g. the price P_e) from one panel to the next'} onClick={addLink} {...tip} />
                                <HeaderButton
                                    icon={layout.column ? <Columns2 className={iconCls} /> : <Rows2 className={iconCls} />}
                                    tip={layout.column ? 'Put the panels side by side' : 'Stack the panels one above the other'}
                                    onClick={toggleLayout}
                                    {...tip}
                                />
                                <HeaderButton icon={<Trash2 className={iconCls} />} tip={`Remove panel ${activeIdx + 1} (the one the tools act on)`} onClick={removeActivePanel} danger {...tip} />
                            </>
                        )}
                    </div>
                )}
            </div>

            {editable && (
                <div
                    className="h-11 border-b border-gray-100 bg-white px-2 flex items-center overflow-x-auto overflow-y-hidden shrink-0"
                    style={{ scrollbarWidth: 'none' }}
                    onWheel={(e) => { if (e.deltaY && !e.ctrlKey) e.currentTarget.scrollLeft += e.deltaY; }}
                >
                    {linkSel !== null && (
                        <div className="flex items-center gap-2 min-w-0 px-1">
                            <span className="text-xs font-semibold text-gray-700 shrink-0">Panel link</span>
                            <span className="text-xs text-gray-500 truncate">Drag an end to move it; both ends stay level. Ends resting on a point move with it.</span>
                            <button onClick={() => deleteLink(linkSel)} className="shrink-0 flex items-center gap-1 text-xs px-2 py-0.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded">
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                        </div>
                    )}
                    <div ref={setBarEl} className={linkSel !== null ? 'hidden' : 'contents'} />
                </div>
            )}

            <div
                ref={containerRef}
                tabIndex={-1}
                className="relative flex-1 overflow-hidden flex justify-center items-center bg-white outline-none"
                style={{ cursor: getCursor() }}
                onMouseMove={onMouseMove}
                onMouseUp={onMouseUp}
                onMouseLeave={onMouseLeave}
                onContextMenu={(e) => { if (onCanvas(e)) e.preventDefault(); }}
            >
                <svg
                    ref={svgRef}
                    width={layout.width}
                    height={layout.height}
                    viewBox={`0 0 ${layout.width} ${layout.height}`}
                    className="select-none"
                    style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', transform: `scale(${zoom})` }}
                    onMouseDownCapture={onSvgMouseDownCapture}
                    onMouseDown={onSvgMouseDown}
                    onContextMenu={(e) => { if (onSvg(e)) e.preventDefault(); }}
                    fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
                >
                    <rect x={0} y={0} width={layout.width} height={layout.height} fill="#ffffff" />

                    <g data-pan="" transform={`translate(${pan.x}, ${pan.y})`}>
                        {multi && editable && (() => {
                            const f = layout.frames[activeIdx];
                            return (
                                <rect
                                    data-noexport=""
                                    x={f.x + 6} y={f.y - 30} width={f.width - 12} height={f.height + 26} rx={12}
                                    fill="rgba(59, 130, 246, 0.035)" stroke="rgba(59, 130, 246, 0.35)" strokeWidth={1.25} strokeDasharray="6,4"
                                    className="pointer-events-none"
                                />
                            );
                        })()}

                        {layout.frames.map((f, i) => (
                            <PanelCanvas
                                key={i}
                                index={i}
                                handlers={handlers}
                                data={views[i]}
                                onDataChange={onDataChange ? (multi ? panelCallbacks[i] : emit) : undefined}
                                width={f.width}
                                height={f.height}
                                offset={{ x: f.x, y: f.y }}
                                figureWidth={layout.width}
                                svgRef={svgRef}
                                clipId={multi ? `${uid}-p${i}` : uid}
                                readOnly={readOnly}
                                activeTool={activeTool}
                                settings={settings}
                                activeColor={activeColor}
                                strokeWidth={strokeWidth}
                                zoom={zoom}
                                pan={pan}
                                onPanChange={onPanChange}
                                onLabelEdit={onLabelEdit ? (multi ? labelCallbacks[i] : onLabelEdit) : undefined}
                                palette={palette}
                                active={i === activeIdx}
                                barEl={barEl}
                                ownsKeys={ownsKeys}
                            />
                        ))}

                        {/* Panel titles */}
                        {multi && layout.frames.map((f, i) => {
                            const t = panelTitleOf(data, i);
                            const canEdit = !readOnly && !!onLabelEdit;
                            if (!t && !(editable && canEdit)) return null;
                            return (
                                <FormattedText
                                    key={`panel-title-${i}`}
                                    data-noexport={t ? undefined : ''}
                                    x={f.x + PADDING - 24}
                                    y={f.y - 12}
                                    text={t || 'Double-click to name this panel'}
                                    textAnchor="start"
                                    fill={t ? '#1f2937' : '#9ca3af'}
                                    className={`${t ? 'font-semibold' : 'italic'} ${canEdit ? 'hover:fill-blue-600' : ''}`}
                                    style={{ fontSize: t ? 15 : 12 }}
                                    onDoubleClick={canEdit ? (e: React.MouseEvent) => { e.stopPropagation(); editPanelTitle(i); } : undefined}
                                />
                            );
                        })}

                        {/* Panel links: a shared value carried from one panel into another */}
                        {links.map((l, i) => {
                            const seg = linkSegment(data, layout, l);
                            if (!seg) return null;
                            const sel = linkSel === i;
                            const hov = hoveredLink === i && linkInteractive && !linkDrag;
                            const w = l.width ?? LINK_DEFAULTS.width;
                            return (
                                <g key={l.id || `link-${i}`}>
                                    {(sel || hov) && (
                                        <line data-noexport="" x1={seg.a.x} y1={seg.a.y} x2={seg.b.x} y2={seg.b.y}
                                            stroke={hov && !sel ? (activeTool === 'eraser' ? 'rgba(239, 68, 68, 0.45)' : 'rgba(59, 130, 246, 0.3)') : 'rgba(59, 130, 246, 0.3)'}
                                            strokeWidth={w + 8} strokeLinecap="round" className="pointer-events-none" />
                                    )}
                                    <line
                                        x1={seg.a.x} y1={seg.a.y} x2={seg.b.x} y2={seg.b.y}
                                        stroke={l.color || LINK_DEFAULTS.color} strokeWidth={w}
                                        strokeDasharray={l.strokeDasharray ?? LINK_DEFAULTS.dash}
                                        className="pointer-events-none"
                                    />
                                    {editable && (
                                        <line
                                            data-noexport=""
                                            x1={seg.a.x} y1={seg.a.y} x2={seg.b.x} y2={seg.b.y}
                                            stroke="transparent" strokeWidth={14}
                                            style={{ cursor: linkInteractive ? (isSelectTool ? (layout.column ? 'ew-resize' : 'ns-resize') : 'pointer') : undefined, pointerEvents: linkInteractive ? 'stroke' : 'none' }}
                                            onMouseDown={(e) => linkMouseDown(e, i, 'line')}
                                            onMouseEnter={(e) => { setHoveredLink(i); if (activeTool === 'eraser' && (e.buttons & 1)) deleteLink(i); }}
                                            onMouseLeave={() => setHoveredLink(null)}
                                        />
                                    )}
                                    {sel && editable && isSelectTool && (['from', 'to'] as const).map(end => {
                                        const p = linkEndPx(data, layout, l[end]);
                                        return (
                                            <g key={end} data-noexport="">
                                                <circle cx={p.x} cy={p.y} r={HANDLE_RADIUS * 2} fill="transparent" className="cursor-move"
                                                    onMouseDown={(e) => linkMouseDown(e, i, end)} />
                                                <circle cx={p.x} cy={p.y} r={HANDLE_RADIUS} fill="rgba(255, 255, 255, 0.85)" stroke="#2563eb" strokeWidth="2" className="pointer-events-none" />
                                            </g>
                                        );
                                    })}
                                </g>
                            );
                        })}
                    </g>
                </svg>
            </div>

            <div className="bg-gray-50 p-3 text-sm text-gray-600 border-t border-gray-200 shrink-0">
                <span
                    className={`${!readOnly && onLabelEdit ? 'cursor-pointer hover:text-blue-600' : ''}`}
                    onDoubleClick={() => !readOnly && onLabelEdit && onLabelEdit('caption', -1, data.caption || 'Figure 1: Economic Diagram')}
                    onMouseEnter={(e) => { if (!readOnly && onLabelEdit) showTooltip(e.currentTarget, 'Double-click to edit caption'); }}
                    onMouseLeave={hideTooltip}
                >
                    {data.caption || 'Figure 1: Economic Diagram'}
                </span>
            </div>
        </div>
    );
};

export default DiagramRenderer;
