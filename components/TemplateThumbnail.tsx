import React, { useEffect, useRef, useState } from 'react';
import type { DiagramData } from '../types';
import { arrowGeometry, curvePathD, ARROW_DEFAULT_COLOR } from '../utils/diagramGeometry';

/**
 * A small, static picture of a diagram for the template gallery. It draws the
 * same geometry as the editor (shared path and arrow helpers) but skips the
 * text, handles and event wiring, so a gallery of 150+ stays light. The SVG is
 * only built once the card scrolls near the viewport.
 */
const W = 240;
const H = 165;
const PAD_L = 14;
const PAD_R = 10;
const PAD_T = 10;
const PAD_B = 12;

const Thumb: React.FC<{ data: DiagramData }> = React.memo(({ data }) => {
    const { xAxis, yAxis } = data;
    const sx = (x: number) => PAD_L + ((x - xAxis.min) / (xAxis.max - xAxis.min || 1)) * (W - PAD_L - PAD_R);
    const sy = (y: number) => H - PAD_B - ((y - yAxis.min) / (yAxis.max - yAxis.min || 1)) * (H - PAD_T - PAD_B);
    const x0 = sx(xAxis.min), y0 = sy(yAxis.min);

    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full" aria-hidden="true">
            {data.shadedRegions.map((r, i) => r.points.length >= 3 && (
                <path key={`r${i}`} d={`M ${r.points.map(p => `${sx(p.x)},${sy(p.y)}`).join(' L ')} Z`} fill={r.color} />
            ))}
            {data.annotatedPoints.map((p, i) => p.showDottedLines && (
                <g key={`dl${i}`} stroke="#cbd5e1" strokeWidth={0.75} strokeDasharray="2,2">
                    <line x1={sx(p.x)} y1={sy(p.y)} x2={sx(p.x)} y2={y0} />
                    <line x1={sx(p.x)} y1={sy(p.y)} x2={x0} y2={sy(p.y)} />
                </g>
            ))}
            <g stroke="#374151" strokeWidth={1.25} strokeLinecap="square">
                <line x1={x0} y1={y0} x2={W - 4} y2={y0} />
                <line x1={x0} y1={y0} x2={x0} y2={4} />
            </g>
            {data.curves.map((c, i) => (
                <path
                    key={`c${i}`}
                    d={curvePathD(c.type, c.points.map(p => ({ x: sx(p.x), y: sy(p.y) })))}
                    fill="none"
                    stroke={c.color}
                    strokeWidth={Math.max(1, c.width * 0.65)}
                    strokeDasharray={c.strokeDasharray ? '3,2' : undefined}
                    strokeLinecap="round"
                />
            ))}
            {(data.arrows ?? []).map((a, i) => {
                if (!a?.from || !a?.to) return null;
                const color = a.color || ARROW_DEFAULT_COLOR;
                const g = arrowGeometry({ x: sx(a.from.x), y: sy(a.from.y) }, { x: sx(a.to.x), y: sy(a.to.y) }, { bend: a.bend, width: 0.9, heads: a.heads });
                return (
                    <g key={`a${i}`}>
                        <path d={g.shaftD} fill="none" stroke={color} strokeWidth={0.9} />
                        {g.heads.map((pts, h) => <polygon key={h} points={pts} fill={color} />)}
                    </g>
                );
            })}
            {data.annotatedPoints.map((p, i) => (
                <circle key={`p${i}`} cx={sx(p.x)} cy={sy(p.y)} r={2} fill={p.color || '#111827'} />
            ))}
        </svg>
    );
});

const TemplateThumbnail: React.FC<{ data: DiagramData; className?: string }> = ({ data, className = '' }) => {
    const ref = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el || visible) return;
        if (typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
        const io = new IntersectionObserver((entries) => {
            if (entries.some(e => e.isIntersecting)) {
                setVisible(true);
                io.disconnect();
            }
        }, { rootMargin: '300px 0px' });
        io.observe(el);
        return () => io.disconnect();
    }, [visible]);

    return (
        <div ref={ref} className={`aspect-[240/165] ${className}`}>
            {visible ? <Thumb data={data} /> : <div className="w-full h-full rounded bg-gray-50" />}
        </div>
    );
};

export default TemplateThumbnail;
