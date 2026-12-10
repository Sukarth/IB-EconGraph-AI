import React from 'react';
import {
    ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Expand, Shrink, Trash2, X, Bold, ChevronUp, ChevronDown, Undo2, Redo2, MoveRight,
} from 'lucide-react';
import type { DiagramData } from '../types';
import { cloneData, convertCurve, defaultShiftDirection, dropLinesOf, parseKey, solidColor, toFillColor, type ShiftDirection } from '../utils/diagramEdit';

interface SelectionPanelProps {
    data: DiagramData;
    selected: string[];
    palette: string[];
    onChange: (d: DiagramData) => void;
    onDelete: () => void;
    onClear: () => void;
    onDuplicateShift: (dir: ShiftDirection) => void;
    showTooltip: (el: HTMLElement, text: string) => void;
    hideTooltip: () => void;
}

const DASHES: { id: string; value: string | undefined; label: string }[] = [
    { id: 'solid', value: undefined, label: 'Solid line' },
    { id: 'dashed', value: '6,4', label: 'Dashed line' },
    { id: 'dotted', value: '2,3', label: 'Dotted line' },
];

const dashId = (v?: string) => (!v ? 'solid' : v === '2,3' || v.startsWith('1,') || v.startsWith('2,') ? 'dotted' : 'dashed');

/**
 * A one-row label field that keeps line breaks (Shift+Enter or Enter adds
 * one; labels may have several lines).
 */
const LabelInput: React.FC<{ value: string; onChange: (v: string) => void; className?: string; placeholder?: string } & React.HTMLAttributes<HTMLTextAreaElement>> = ({ value, onChange, className, placeholder, ...rest }) => (
    <textarea
        rows={1}
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        className={`${className ?? ''} resize-none overflow-hidden leading-5 py-0.5 whitespace-pre`}
        spellCheck={false}
        {...rest}
    />
);

const FONT_MIN = 8;
const FONT_MAX = 64;

const POINT_LABEL_POSITIONS =['top-right', 'top', 'top-left', 'left', 'right', 'bottom-left', 'bottom', 'bottom-right'] as const;

const btn = 'h-7 min-w-7 px-1.5 inline-flex items-center justify-center rounded-md text-xs font-medium transition-colors';
const btnIdle = 'text-gray-600 hover:bg-gray-100';
const btnOn = 'bg-blue-100 text-blue-700';
const input = 'h-7 text-xs border border-gray-200 rounded-md px-2 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100 bg-white';
const group = 'flex items-center gap-1 pl-2 ml-1 border-l border-gray-200';
const caption = 'text-[10px] uppercase font-bold text-gray-400 mr-0.5';

/**
 * Floating properties bar for the current selection: colour, width, dash,
 * labels, curve/arrow options, and the duplicate-and-shift action.
 */
const SelectionPanel: React.FC<SelectionPanelProps> = ({
    data, selected, palette, onChange, onDelete, onClear, onDuplicateShift, showTooltip, hideTooltip,
}) => {
    const parsed = selected.map(parseKey);
    const of = (type: string) => parsed.filter(p => p.type === type).map(p => p.index);
    const curves = of('curve').filter(i => data.curves[i]);
    const arrows = of('arrow').filter(i => data.arrows?.[i]);
    const points = of('annotation').filter(i => data.annotatedPoints[i]);
    const labels = of('textLabel').filter(i => data.textLabels?.[i]);
    const regions = of('region').filter(i => data.shadedRegions[i]);
    const single = parsed.length === 1 ? parsed[0] : null;
    const stroked = curves.length + arrows.length > 0;
    const hasText = curves.some(i => data.curves[i].label) || points.length > 0 || labels.length > 0;

    const update = (fn: (d: DiagramData) => void) => {
        const d = cloneData(data);
        fn(d);
        onChange(d);
    };

    const tip = (text: string) => ({
        onMouseEnter: (e: React.MouseEvent<HTMLElement>) => showTooltip(e.currentTarget, text),
        onMouseLeave: hideTooltip,
        'aria-label': text,
    });

    // Current values, read from the first selected element that has them.
    const firstColor = (() => {
        // Generated or imported curves may lack a colour (OpenRouter has no schema).
        if (curves.length) return data.curves[curves[0]].color || '#111827';
        if (arrows.length) return data.arrows![arrows[0]].color || '#111827';
        if (points.length) return data.annotatedPoints[points[0]].color || '#111827';
        if (labels.length) return data.textLabels![labels[0]].color || '#111827';
        if (regions.length) return solidColor(data.shadedRegions[regions[0]].color);
        return '';
    })();
    const firstWidth = curves.length ? data.curves[curves[0]].width : arrows.length ? (data.arrows![arrows[0]].width ?? 1.5) : 2;
    const firstDash = dashId(curves.length ? data.curves[curves[0]].strokeDasharray : arrows.length ? data.arrows![arrows[0]].strokeDasharray : undefined);
    const firstFont = labels.length ? (data.textLabels![labels[0]].fontSize || 14)
        : curves.length ? (data.curves[curves[0]].fontSize || 14)
            : points.length ? (data.annotatedPoints[points[0]].fontSize || 14) : 14;

    const setColor = (color: string) => update(d => {
        curves.forEach(i => { d.curves[i].color = color; });
        arrows.forEach(i => { d.arrows![i].color = color; });
        points.forEach(i => { d.annotatedPoints[i].color = color; });
        labels.forEach(i => { d.textLabels![i].color = color; });
        regions.forEach(i => {
            const alpha = d.shadedRegions[i].color.match(/rgba\([^)]*,\s*([\d.]+)\s*\)/)?.[1];
            d.shadedRegions[i].color = toFillColor(color, alpha ? parseFloat(alpha) : 0.3);
        });
    });
    const setWidth = (w: number) => update(d => {
        curves.forEach(i => { d.curves[i].width = w; });
        arrows.forEach(i => { d.arrows![i].width = w; });
    });
    const setDash = (v: string | undefined) => update(d => {
        curves.forEach(i => { if (v) d.curves[i].strokeDasharray = v; else delete d.curves[i].strokeDasharray; });
        arrows.forEach(i => { if (v) d.arrows![i].strokeDasharray = v; else delete d.arrows![i].strokeDasharray; });
    });
    const setFont = (size: number) => update(d => {
        const s = Math.max(FONT_MIN, Math.min(FONT_MAX, size));
        labels.forEach(i => { d.textLabels![i].fontSize = s; });
        curves.forEach(i => { d.curves[i].fontSize = s; });
        points.forEach(i => { d.annotatedPoints[i].fontSize = s; });
    });
    // Ctrl+D / Ctrl+Shift+D shift the first selected curve in its usual
    // increase / decrease direction (outward for a PPC, up for a flat line,
    // else right): name the shortcut on the button that does the same.
    const shiftKeys = curves.length && data.curves[curves[0]].points?.length ? {
        inc: defaultShiftDirection(data.curves[curves[0]], true, data),
        dec: defaultShiftDirection(data.curves[curves[0]], false, data),
    } : null;
    const shiftTip = (dir: ShiftDirection, text: string) =>
        shiftKeys?.inc === dir ? `${text} (Ctrl+D)` : shiftKeys?.dec === dir ? `${text} (Ctrl+Shift+D)` : text;

    // What is typed in the font size field while it is not a size yet, for
    // the selection it was typed for (a new selection starts clean).
    const selKey = selected.join(',');
    const [draft, setDraft] = React.useState<{ sel: string; text: string } | null>(null);
    const fontDraft = draft?.sel === selKey ? draft.text : null;
    const setFontDraft = (text: string | null) => setDraft(text === null ? null : { sel: selKey, text });
    const commitFont = () => {
        if (fontDraft === null) return;
        const v = parseInt(fontDraft, 10);
        setFontDraft(null);
        if (!isNaN(v) && v !== firstFont) setFont(v);
    };

    return (
        <div
            className="flex items-center min-w-max"
            onMouseDown={e => e.stopPropagation()}
            onDoubleClick={e => e.stopPropagation()}
        >
            <div className="flex items-center">
                <span className="text-xs font-semibold text-blue-700 px-1 whitespace-nowrap">{selected.length} selected</span>

                {firstColor !== '' && (
                    <div className={group}>
                        {palette.slice(0, 8).map(c => (
                            <button
                                key={c}
                                onClick={() => setColor(c)}
                                {...tip(`Colour ${c.toUpperCase()}`)}
                                className={`w-4 h-4 rounded-sm border border-black/10 ${firstColor.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-offset-1 ring-blue-500' : ''}`}
                                style={{ backgroundColor: c }}
                            />
                        ))}
                    </div>
                )}

                {stroked && (
                    <div className={group}>
                        <select
                            value={firstWidth}
                            onChange={e => setWidth(Number(e.target.value))}
                            className={`${input} w-14 px-1`}
                            {...tip('Line width')}
                        >
                            {[1, 1.5, 2, 2.5, 3, 4, 5, 6].map(w => <option key={w} value={w}>{w}px</option>)}
                        </select>
                        {DASHES.map(ds => (
                            <button key={ds.id} onClick={() => setDash(ds.value)} className={`${btn} ${firstDash === ds.id ? btnOn : btnIdle}`} {...tip(ds.label)}>
                                <svg width="22" height="8" aria-hidden="true"><line x1="1" y1="4" x2="21" y2="4" stroke="currentColor" strokeWidth="2" strokeDasharray={ds.value} /></svg>
                            </button>
                        ))}
                    </div>
                )}

                {hasText && (
                    <div className={group}>
                        <span className={caption}>Font</span>
                        <input
                            type="number" min={FONT_MIN} max={FONT_MAX} value={fontDraft ?? firstFont}
                            onChange={e => {
                                // A size in range applies at once (spinner, typing "20").
                                // Anything else is a half-typed number ("2" on the way
                                // to "20"): keep it as typed and clamp it only on Enter
                                // or when leaving the field.
                                const v = Number(e.target.value);
                                if (e.target.value !== '' && Number.isInteger(v) && v >= FONT_MIN && v <= FONT_MAX) {
                                    setFontDraft(null);
                                    setFont(v);
                                } else {
                                    setFontDraft(e.target.value);
                                }
                            }}
                            onBlur={commitFont}
                            onKeyDown={e => {
                                if (e.key === 'Enter') commitFont();
                                else if (e.key === 'Escape') setFontDraft(null);
                            }}
                            className={`${input} w-12 px-1`}
                            {...tip('Font size')}
                        />
                        <div className="flex flex-col -space-y-1">
                            <button className="p-0.5 hover:bg-gray-100 rounded text-gray-500" onClick={() => setFont(firstFont + 1)} {...tip('Larger text')}><ChevronUp className="w-3 h-3" /></button>
                            <button className="p-0.5 hover:bg-gray-100 rounded text-gray-500" onClick={() => setFont(firstFont - 1)} {...tip('Smaller text')}><ChevronDown className="w-3 h-3" /></button>
                        </div>
                    </div>
                )}

                {curves.length > 0 && (
                    <div className={group}>
                        <span className={caption}>Shift</span>
                        <button className={`${btn} ${btnIdle}`} onClick={() => onDuplicateShift('left')} {...tip(shiftTip('left', 'Duplicate shifted left, with a shift arrow'))}><ArrowLeft className="w-3.5 h-3.5" /></button>
                        <button className={`${btn} ${btnIdle}`} onClick={() => onDuplicateShift('right')} {...tip(shiftTip('right', 'Duplicate shifted right, with a shift arrow'))}><ArrowRight className="w-3.5 h-3.5" /></button>
                        <button className={`${btn} ${btnIdle}`} onClick={() => onDuplicateShift('up')} {...tip(shiftTip('up', 'Duplicate shifted up, with a shift arrow'))}><ArrowUp className="w-3.5 h-3.5" /></button>
                        <button className={`${btn} ${btnIdle}`} onClick={() => onDuplicateShift('down')} {...tip(shiftTip('down', 'Duplicate shifted down, with a shift arrow'))}><ArrowDown className="w-3.5 h-3.5" /></button>
                        <button className={`${btn} ${btnIdle}`} onClick={() => onDuplicateShift('out')} {...tip(shiftTip('out', 'Duplicate shifted outward from the origin (PPC growth), with a shift arrow'))}><Expand className="w-3.5 h-3.5" /></button>
                        <button className={`${btn} ${btnIdle}`} onClick={() => onDuplicateShift('in')} {...tip(shiftTip('in', 'Duplicate shifted inward toward the origin, with a shift arrow'))}><Shrink className="w-3.5 h-3.5" /></button>
                    </div>
                )}

            </div>

            {single && (
                <div className="flex items-center pl-2 ml-1 border-l border-gray-200">
                    {single.type === 'curve' && data.curves[single.index] && (() => {
                        const i = single.index;
                        const c = data.curves[i];
                        const smooth = c.type === 'spline' || c.type === 'bezier';
                        return (
                            <>
                                <span className={caption}>Label</span>
                                <LabelInput
                                    className={`${input} w-24`} value={c.label} placeholder="e.g. D_1"
                                    onChange={v => update(d => { d.curves[i].label = v; })}
                                    {...tip('Curve label. Use _ for subscripts: D_1, MC_{new}. Drag the label on the diagram to move it.')}
                                />
                                <div className={group}>
                                    <span className={caption}>At</span>
                                    {(['end', 'start'] as const).map(pos => (
                                        <button key={pos}
                                            className={`${btn} ${(c.labelPosition ?? 'end') === pos ? btnOn : btnIdle}`}
                                            onClick={() => update(d => { d.curves[i].labelPosition = pos; delete d.curves[i].labelOffset; })}
                                        >{pos === 'end' ? 'End' : 'Start'}</button>
                                    ))}
                                </div>
                                <div className={group}>
                                    <button className={`${btn} ${!smooth ? btnOn : btnIdle}`} onClick={() => update(d => { d.curves[i] = convertCurve(d.curves[i], 'linear'); })} {...tip('Straight segments (kinked line)')}>Straight</button>
                                    <button className={`${btn} ${smooth ? btnOn : btnIdle}`} onClick={() => update(d => { d.curves[i] = convertCurve(d.curves[i], 'spline'); })} {...tip('Smooth curve through the points')}>Smooth</button>
                                </div>
                            </>
                        );
                    })()}

                    {single.type === 'arrow' && data.arrows?.[single.index] && (() => {
                        const i = single.index;
                        const a = data.arrows![i];
                        const heads = a.heads ?? 'end';
                        const bend = a.bend || 0;
                        const brace = a.style === 'brace';
                        return (
                            <>
                                <span className={caption}>Label</span>
                                <LabelInput
                                    className={`${input} w-24`} value={a.label ?? ''} placeholder="optional"
                                    onChange={v => update(d => { if (v) d.arrows![i].label = v; else delete d.arrows![i].label; })}
                                />
                                <div className={group}>
                                    <span className={caption}>Side</span>
                                    {([undefined, 'left', 'right'] as const).map(s => (
                                        <button key={s ?? 'auto'} className={`${btn} ${a.labelSide === s ? btnOn : btnIdle}`}
                                            onClick={() => update(d => { if (s) d.arrows![i].labelSide = s; else delete d.arrows![i].labelSide; })}
                                            {...tip(s ? `Label on the ${s} of the direction` : 'Label placed automatically')}>
                                            {s === 'left' ? 'Left' : s === 'right' ? 'Right' : 'Auto'}
                                        </button>
                                    ))}
                                </div>
                                <div className={group}>
                                    <button className={`${btn} ${brace ? btnIdle : btnOn}`} onClick={() => update(d => { delete d.arrows![i].style; })} {...tip('Arrow')}>Arrow</button>
                                    <button className={`${btn} ${brace ? btnOn : btnIdle}`} onClick={() => update(d => { d.arrows![i].style = 'brace'; })} {...tip('Curly brace marking a gap (e.g. output gap)')}>Brace</button>
                                </div>
                                {!brace && (
                                    <>
                                        <div className={group}>
                                            <span className={caption}>Heads</span>
                                            {(['end', 'both', 'none'] as const).map(h => (
                                                <button key={h} className={`${btn} ${heads === h ? btnOn : btnIdle}`} onClick={() => update(d => { d.arrows![i].heads = h; })}>
                                                    {h === 'end' ? 'One' : h === 'both' ? 'Both' : 'None'}
                                                </button>
                                            ))}
                                        </div>
                                        <div className={group}>
                                            <span className={caption}>Bend</span>
                                            <button className={`${btn} ${bend === 0 ? btnOn : btnIdle}`} onClick={() => update(d => { delete d.arrows![i].bend; })} {...tip('Straight')}><MoveRight className="w-3.5 h-3.5" /></button>
                                            <button className={`${btn} ${bend > 0 ? btnOn : btnIdle}`} onClick={() => update(d => { d.arrows![i].bend = 0.25; })} {...tip('Curve to the left of the direction (or drag the middle handle)')}><Undo2 className="w-3.5 h-3.5" /></button>
                                            <button className={`${btn} ${bend < 0 ? btnOn : btnIdle}`} onClick={() => update(d => { d.arrows![i].bend = -0.25; })} {...tip('Curve to the right of the direction (or drag the middle handle)')}><Redo2 className="w-3.5 h-3.5" /></button>
                                        </div>
                                    </>
                                )}
                            </>
                        );
                    })()}

                    {single.type === 'annotation' && data.annotatedPoints[single.index] && (() => {
                        const i = single.index;
                        const p = data.annotatedPoints[i];
                        return (
                            <>
                                <span className={caption}>Label</span>
                                <LabelInput className={`${input} w-16`} value={p.label} placeholder="E_1"
                                    onChange={v => update(d => { d.annotatedPoints[i].label = v; })} />
                                <select className={`${input} px-1`} value={p.labelPosition ?? 'top-right'}
                                    onChange={e => update(d => { d.annotatedPoints[i].labelPosition = e.target.value as typeof POINT_LABEL_POSITIONS[number]; })}
                                    {...tip('Label position')}>
                                    {POINT_LABEL_POSITIONS.map(pos => <option key={pos} value={pos}>{pos.replace('-', ' ')}</option>)}
                                </select>
                                <div className={group}>
                                    <span className={caption}>Lines</span>
                                    <select className={`${input} px-1`} value={dropLinesOf(p)}
                                        onChange={e => update(d => {
                                            const v = e.target.value as 'both' | 'x' | 'y' | 'none';
                                            d.annotatedPoints[i].dropLines = v;
                                            d.annotatedPoints[i].showDottedLines = v !== 'none';
                                        })}
                                        {...tip('Dotted lines to the axes')}>
                                        <option value="both">To both axes</option>
                                        <option value="x">Down to x axis</option>
                                        <option value="y">Across to y axis</option>
                                        <option value="none">None</option>
                                    </select>
                                    <label className="flex items-center gap-1 text-xs text-gray-600 cursor-pointer ml-1">
                                        <input type="checkbox" checked={!p.hideDot}
                                            onChange={e => update(d => { if (e.target.checked) delete d.annotatedPoints[i].hideDot; else d.annotatedPoints[i].hideDot = true; })} />
                                        Dot
                                    </label>
                                </div>
                                <div className={group}>
                                    <span className={caption}>On axes</span>
                                    <input className={`${input} w-14`} value={p.yLabel ?? ''} placeholder="P_1"
                                        onChange={e => update(d => { if (e.target.value) d.annotatedPoints[i].yLabel = e.target.value; else delete d.annotatedPoints[i].yLabel; })}
                                        {...tip('Label on the vertical axis, e.g. P_1')} />
                                    <input className={`${input} w-14`} value={p.xLabel ?? ''} placeholder="Q_1"
                                        onChange={e => update(d => { if (e.target.value) d.annotatedPoints[i].xLabel = e.target.value; else delete d.annotatedPoints[i].xLabel; })}
                                        {...tip('Label on the horizontal axis, e.g. Q_1')} />
                                </div>
                            </>
                        );
                    })()}

                    {single.type === 'textLabel' && data.textLabels?.[single.index] && (() => {
                        const i = single.index;
                        const l = data.textLabels![i];
                        return (
                            <>
                                <span className={caption}>Text</span>
                                <LabelInput className={`${input} w-48`} value={l.text}
                                    onChange={v => update(d => { d.textLabels![i].text = v; })}
                                    {...tip('Text. Enter starts a new line; _ makes subscripts')} />
                                <button className={`${btn} ml-1 ${l.fontWeight === 'bold' ? btnOn : btnIdle}`}
                                    onClick={() => update(d => { d.textLabels![i].fontWeight = l.fontWeight === 'bold' ? 'normal' : 'bold'; })}
                                    {...tip('Bold')}><Bold className="w-3.5 h-3.5" /></button>
                            </>
                        );
                    })()}

                    {single.type === 'region' && data.shadedRegions[single.index] && (() => {
                        const i = single.index;
                        const r = data.shadedRegions[i];
                        return (
                            <>
                                <span className={caption}>Label</span>
                                <input className={`${input} w-32`} value={r.label} placeholder="e.g. CS, DWL"
                                    onChange={e => update(d => { d.shadedRegions[i].label = e.target.value; })} />
                            </>
                        );
                    })()}
                </div>
            )}

            <div className={group}>
                <button onClick={onDelete} className={`${btn} text-red-600 hover:bg-red-50`} {...tip('Delete (Del)')}><Trash2 className="w-3.5 h-3.5" /></button>
                <button onClick={onClear} className={`${btn} ${btnIdle}`} {...tip('Deselect (Esc)')}><X className="w-3.5 h-3.5" /></button>
            </div>
        </div>
    );
};

export default SelectionPanel;
