import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { DiagramData } from '../types';
import { arrowGeometry, curvePathD, sampleCurvePts, ARROW_DEFAULT_COLOR, ARROW_DEFAULT_WIDTH } from '../utils/diagramGeometry';
import {
    canvasScale, labelSpans, layoutAxisLabels, layoutCurveLabels, pointLabelPlacement, polygonCentroid, SCRIPT_SCALE,
    type Anchor, type Baseline,
} from '../utils/diagramLayout';
import { dropLinesOf } from '../utils/diagramEdit';
import { figureLayout, linkSegment, panelData, panelTitleOf, LINK_DEFAULTS } from '../utils/panels';

/**
 * A small, static picture of a diagram for the template gallery. It is laid
 * out on the editor's own 800 x 550 canvas with the editor's geometry and
 * label placement (utils/diagramGeometry, utils/diagramLayout), then scaled
 * down, so it shows what the template opens as. It skips the grid, handles
 * and event wiring, and the SVG is only built once the card scrolls near the
 * visible part of the gallery (ThumbnailScrollRoot), so 200+ stay light.
 */
const W = 800;
const H = 550;
/** Lines are drawn thicker than in the editor so they survive the scaling down. */
const STROKE = 1.8;
/**
 * Graph labels are drawn a little larger than in the editor (at the editor's
 * anchor points) so they stay legible at gallery size. Flowcharts (no axes)
 * keep the editor's proportions: their text has to fit its boxes.
 */
const GRAPH_FONT = 1.25;
const MULTI_FONT = 1.5;
const FontScale = React.createContext(1);

const Label: React.FC<{
    text: string; x: number; y: number; anchor?: Anchor; baseline?: Baseline;
    size: number; fill: string; weight?: number;
}> = ({ text, x, y, anchor = 'middle', baseline, size, fill, weight = 400 }) => {
    const k = React.useContext(FontScale);
    const spans = labelSpans(text, baseline);
    if (!spans.length) return null;
    return (
        <text x={x} y={y} textAnchor={anchor} dominantBaseline={baseline} fontSize={size * k} fontWeight={weight} fill={fill}>
            {spans.map((s, i) => (
                <tspan key={i} x={s.newLine ? x : undefined} dy={s.dy === '0em' ? undefined : s.dy} fontSize={s.script ? `${SCRIPT_SCALE}em` : undefined}>
                    {s.content}
                </tspan>
            ))}
        </text>
    );
};

/** One panel (or the whole of a single diagram) on its own w x h canvas. */
const PanelThumb: React.FC<{ data: DiagramData; clipId: string; w: number; h: number; font: number }> = ({ data, clipId, w, h, font }) => {
    const s = useMemo(() => canvasScale(data, w, h), [data, w, h]);
    const { mapX, mapY, plot, axisXpx, axisYpx } = s;
    const showAxes = data.showAxes !== false;
    const px = (p: { x: number; y: number }) => ({ x: mapX(p.x), y: mapY(p.y) });

    const polys = useMemo(() => data.curves.map(c => sampleCurvePts(c.type, (c.points ?? []).map(px))), [data, s]); // eslint-disable-line react-hooks/exhaustive-deps
    // Laid out at the enlarged thumbnail font size, so long labels near the
    // right edge slide back far enough to stay inside the picture.
    const curveLabels = useMemo(
        () => layoutCurveLabels(data.curves.map(c => ({ ...c, fontSize: (c.fontSize || 14) * font })), polys, s, showAxes),
        [data, polys, s, showAxes, font],
    );
    const axisLabels = useMemo(() => layoutAxisLabels(data.annotatedPoints, s), [data, s]);

    return (
        <>
            <defs>
                <clipPath id={clipId}><rect x={plot.x0} y={plot.y0} width={plot.x1 - plot.x0} height={plot.y1 - plot.y0} /></clipPath>
            </defs>

            {data.shadedRegions.map((r, i) => {
                const pts = (r.points ?? []).map(px);
                if (pts.length < 3) return null;
                const c = r.label ? (r.labelPoint ? px(r.labelPoint) : polygonCentroid(pts)) : null;
                return (
                    <g key={`r${i}`}>
                        <path d={`M ${pts.map(p => `${p.x},${p.y}`).join(' L ')} Z`} fill={r.color} />
                        {c && <Label text={r.label} x={c.x} y={c.y} baseline="central" size={r.fontSize || 12} fill="#374151" weight={600} />}
                    </g>
                );
            })}

            {showAxes && (
                <g>
                    <g stroke="#374151" strokeWidth={2 * STROKE}>
                        <line x1={plot.x0} y1={axisYpx} x2={plot.x1 - 12} y2={axisYpx} />
                        <line x1={axisXpx} y1={plot.y1} x2={axisXpx} y2={plot.y0 + 12} />
                    </g>
                    <polygon points={`${plot.x1 + 2},${axisYpx} ${plot.x1 - 18},${axisYpx - 7} ${plot.x1 - 18},${axisYpx + 7}`} fill="#374151" />
                    <polygon points={`${axisXpx},${plot.y0 - 2} ${axisXpx - 7},${plot.y0 + 18} ${axisXpx + 7},${plot.y0 + 18}`} fill="#374151" />
                    <Label text={data.xAxis.label} x={plot.x1} y={axisYpx === plot.y1 ? h - 60 + 35 : axisYpx + 20} anchor="end" size={14} fill="#374151" weight={600} />
                    <Label text={data.yAxis.label} x={axisXpx - 8} y={60 - 16} anchor="start" size={14} fill="#374151" weight={600} />
                    {(axisYpx !== plot.y1 || axisXpx !== plot.x0) && (
                        <text x={axisXpx - 6} y={axisYpx + 6} textAnchor="end" dominantBaseline="hanging" fill="#374151" fontSize={13}>0</text>
                    )}
                </g>
            )}

            <g clipPath={`url(#${clipId})`}>
                {data.curves.map((c, i) => (
                    <path
                        key={`c${i}`}
                        d={curvePathD(c.type, (c.points ?? []).map(px))}
                        fill="none"
                        stroke={c.color}
                        strokeWidth={c.width * STROKE}
                        strokeDasharray={c.strokeDasharray}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                ))}
            </g>

            {(data.arrows ?? []).map((a, i) => {
                if (!a?.from || !a?.to) return null;
                const color = a.color || ARROW_DEFAULT_COLOR;
                const w = (a.width ?? ARROW_DEFAULT_WIDTH);
                const g = arrowGeometry(px(a.from), px(a.to), { bend: a.bend, width: w, heads: a.heads, labelSide: a.labelSide, style: a.style });
                return (
                    <g key={`a${i}`}>
                        <path d={g.shaftD} fill="none" stroke={color} strokeWidth={w * STROKE} strokeDasharray={a.strokeDasharray} />
                        {g.heads.map((pts, h) => <polygon key={h} points={pts} fill={color} />)}
                        {a.label && <Label text={a.label} x={g.label.x} y={g.label.y} anchor={g.label.anchor} baseline={g.label.baseline} size={13} fill={color} weight={600} />}
                    </g>
                );
            })}

            {data.annotatedPoints.map((p, i) => {
                const cx = mapX(p.x), cy = mapY(p.y);
                const drop = dropLinesOf(p);
                const size = p.fontSize || 14;
                const lp = pointLabelPlacement(cx, cy, p.labelPosition);
                return (
                    <g key={`p${i}`}>
                        <g stroke="#9ca3af" strokeWidth={STROKE} strokeDasharray="4,4">
                            {(drop === 'both' || drop === 'x') && <line x1={cx} y1={cy} x2={cx} y2={axisYpx} />}
                            {(drop === 'both' || drop === 'y') && <line x1={cx} y1={cy} x2={axisXpx} y2={cy} />}
                        </g>
                        {showAxes && p.xLabel && !axisLabels.hidden.has(`x-${i}`) && (
                            <Label text={p.xLabel} x={axisLabels.x.get(i) ?? cx} y={cy > axisYpx + 1 ? axisYpx - 7 : axisYpx + 7}
                                baseline={cy > axisYpx + 1 ? 'auto' : 'hanging'} size={size} fill="#111827" weight={600} />
                        )}
                        {showAxes && p.yLabel && !axisLabels.hidden.has(`y-${i}`) && (
                            <Label text={p.yLabel} x={cx < axisXpx - 1 ? axisXpx + 8 : axisXpx - 8} y={axisLabels.y.get(i) ?? cy}
                                anchor={cx < axisXpx - 1 ? 'start' : 'end'} baseline="central" size={size} fill="#111827" weight={600} />
                        )}
                        {!p.hideDot && <circle cx={cx} cy={cy} r={6} fill={p.color || '#111827'} stroke="white" strokeWidth={1.5} />}
                        <Label text={p.label} x={lp.x} y={lp.y} anchor={lp.anchor} baseline={lp.baseline} size={size} fill="#1f2937" weight={700} />
                    </g>
                );
            })}

            {data.curves.map((c, i) => {
                const place = curveLabels[i];
                return place && <Label key={`cl${i}`} text={c.label} x={place.x} y={place.y} anchor={place.anchor} baseline={place.baseline} size={c.fontSize || 14} fill={c.color} weight={700} />;
            })}

            {(data.textLabels ?? []).map((t, i) => (
                <Label key={`t${i}`} text={t.text} x={mapX(t.x)} y={mapY(t.y)} baseline="central" size={t.fontSize || 14}
                    fill={t.color || '#111827'} weight={t.fontWeight === 'bold' ? 700 : 400} />
            ))}
        </>
    );
};

const Thumb: React.FC<{ data: DiagramData; clipId: string }> = React.memo(({ data, clipId }) => {
    const layout = useMemo(() => figureLayout(data, W, H), [data]);
    const multi = layout.frames.length > 1;
    // A multi-panel figure is shrunk further to fit the card, so its labels
    // are enlarged a little more.
    const font = data.showAxes === false ? 1 : multi ? MULTI_FONT : GRAPH_FONT;
    return (
        <FontScale.Provider value={font}>
        <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="w-full h-full" aria-hidden="true" fontFamily="Inter, ui-sans-serif, system-ui, sans-serif">
            {layout.frames.map((f, i) => {
                const pd = panelData(data, i);
                const body = <PanelThumb data={pd} clipId={multi ? `${clipId}-p${i}` : clipId} w={f.width} h={f.height} font={pd.showAxes === false ? 1 : font} />;
                return multi ? <g key={i} transform={`translate(${f.x}, ${f.y})`}>{body}</g> : <React.Fragment key={i}>{body}</React.Fragment>;
            })}
            {multi && layout.frames.map((f, i) => {
                const t = panelTitleOf(data, i);
                return t ? <Label key={`pt${i}`} text={t} x={f.x + 36} y={f.y - 12} anchor="start" size={15} fill="#1f2937" weight={600} /> : null;
            })}
            {multi && (data.panelLinks ?? []).map((l, i) => {
                const seg = linkSegment(data, layout, l);
                return seg && (
                    <line key={`l${i}`} x1={seg.a.x} y1={seg.a.y} x2={seg.b.x} y2={seg.b.y}
                        stroke={l.color || LINK_DEFAULTS.color} strokeWidth={(l.width ?? LINK_DEFAULTS.width) * STROKE}
                        strokeDasharray={l.strokeDasharray ?? LINK_DEFAULTS.dash} />
                );
            })}
        </svg>
        </FontScale.Provider>
    );
});

/**
 * The scrolling element the thumbnails sit in. rootMargin only grows the
 * observer's root, and every scrolling ancestor still clips the target at its
 * own edge, so against the viewport the 300px lead below never applied
 * inside a scroll box: each card was built only once it was already in view.
 * Observing relative to the scroller makes the margin work.
 */
export const ThumbnailScrollRoot = React.createContext<React.RefObject<HTMLElement | null> | null>(null);

const TemplateThumbnail: React.FC<{ data: DiagramData; className?: string }> = ({ data, className = '' }) => {
    const ref = useRef<HTMLDivElement>(null);
    const scrollRoot = React.useContext(ThumbnailScrollRoot);
    const [visible, setVisible] = useState(false);
    const clipId = `thumb-clip-${React.useId().replace(/:/g, '')}`;

    useEffect(() => {
        const el = ref.current;
        if (!el || visible) return;
        if (typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
        const io = new IntersectionObserver((entries) => {
            if (entries.some(e => e.isIntersecting)) {
                setVisible(true);
                io.disconnect();
            }
        }, { root: scrollRoot?.current ?? null, rootMargin: '300px 0px' });
        io.observe(el);
        return () => io.disconnect();
    }, [visible, scrollRoot]);

    return (
        <div ref={ref} className={`aspect-[800/550] ${className}`}>
            {visible ? <Thumb data={data} clipId={clipId} /> : <div className="w-full h-full rounded bg-gray-50" />}
        </div>
    );
};

export default TemplateThumbnail;
