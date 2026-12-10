// Measuring economic activity: the business cycle (Tragakes ch 8).
// Not drawn: Fig 8.1 and 8.2 (circular flow), the same models as the intro
// unit's circular flow figures.
import type { DiagramTemplate } from '../types';
import { AXES, COLOR, arrow, point, pt, segment, spline, text, tpl } from './helpers';

const TOPIC = 'Measuring economic activity';

// Tragakes Fig 8.3
const cycle = (() => {
    const trend = (x: number) => 24 + 0.36 * x;
    const peak1 = pt(14, 35), trough1 = pt(32, 27), peak2 = pt(48, 62), trough2 = pt(64, 38);
    return tpl({
        id: 'macro-business-cycle',
        name: 'The business cycle',
        description: 'Real GDP fluctuates around its long-term growth trend (potential output) through expansions, peaks, contractions and troughs.',
        topic: TOPIC,
        keywords: ['business cycle', 'trade cycle', 'peak', 'trough', 'expansion', 'contraction', 'recession', 'potential output', 'long-term trend'],
    }, {
        axes: AXES.cycle,
        curves: [
            segment('trend', 'Potential output', COLOR.lras, pt(5, trend(5)), pt(86, trend(86)), { strokeDasharray: '6,4' }),
            spline('gdp', 'Actual GDP', COLOR.gdp, [pt(5, 25), peak1, trough1, peak2, trough2, pt(88, 80)]),
        ],
        points: [
            point(peak1, { label: 'Peak', pos: 'top', dotted: false }),
            point(trough1, { label: 'Trough', pos: 'bottom', dotted: false }),
            point(peak2, { label: 'Peak', pos: 'top', dotted: false }),
            point(trough2, { label: 'Trough', pos: 'bottom', dotted: false }),
        ],
        labels: [
            text('expansion', 33, 52, 'Expansion'),
            text('contraction', 67, 57, 'Contraction'),
        ],
    });
})();

// Tragakes Fig 8.4
const outputGaps = (() => {
    const trend = (x: number) => 26 + 0.4 * x;
    const a = pt(11, trend(11)), d = pt(36, 64.5), b = pt(52, trend(52)), e = pt(58, 42), c = pt(78, trend(78));
    return tpl({
        id: 'macro-business-cycle-output-gaps',
        name: 'Output gaps in the business cycle',
        description: 'When actual GDP is above potential GDP unemployment is below its natural rate, and when it is below potential GDP unemployment is above its natural rate.',
        topic: TOPIC,
        keywords: ['output gap', 'actual output', 'potential output', 'natural rate of unemployment', 'business cycle', 'unemployment'],
    }, {
        axes: AXES.cycle,
        curves: [
            segment('trend', '', COLOR.lras, pt(5, trend(5)), pt(92, trend(92)), { strokeDasharray: '6,4' }),
            spline('gdp', 'Actual GDP', COLOR.gdp, [pt(8, 14), a, pt(28, 66), d, b, e, pt(68, 37), c, pt(84, 82)]),
        ],
        points: [
            point(a, { label: 'a', pos: 'bottom-right', dotted: false }),
            point(d, { label: 'd', pos: 'top-right', dotted: false }),
            point(b, { label: 'b', pos: 'top-right', dotted: false }),
            point(e, { label: 'e', pos: 'top-right', dotted: false }),
            point(c, { label: 'c', pos: 'bottom-right', dotted: false }),
        ],
        labels: [
            text('trend-name', 91, 56, 'Potential output'),
            text('above-1', 40, 80, 'Actual GDP > potential GDP:'),
            text('above-2', 40, 75, 'unemployment < natural rate'),
            text('below-1', 48, 24, 'Actual GDP < potential GDP:'),
            text('below-2', 48, 19, 'unemployment > natural rate'),
            text('expansion', 12, 56, 'Expansion'),
            text('contraction', 53, 62, 'Contraction'),
        ],
        arrows: [
            arrow('to-d', pt(34, 72.5), pt(35.3, 66.6)),
            arrow('to-e', pt(56, 27.5), pt(57.7, 39.6)),
        ],
    });
})();

// Tragakes Fig 8.5a
const smoothing = (() => {
    const trend = (x: number) => 25 + 0.4 * x;
    const xs = [20, 40, 58, 76];
    const big = [pt(10, 17), pt(20, 47), pt(40, 27), pt(58, 62.2), pt(76, 43.4), pt(90, 77)];
    const small = [pt(14, trend(14)), pt(20, 38), pt(40, 36), pt(58, 53.2), pt(76, 50.4), pt(90, 66)];
    return tpl({
        id: 'macro-reducing-fluctuations',
        name: 'Reducing economic fluctuations',
        description: 'Macroeconomic policy aims to make the fluctuations of real GDP around its long-term trend smaller, for price stability and full employment.',
        topic: TOPIC,
        keywords: ['business cycle', 'stabilisation', 'fluctuations', 'price stability', 'full employment', 'macroeconomic objectives'],
    }, {
        axes: AXES.cycle,
        curves: [
            segment('trend', '', COLOR.lras, pt(5, trend(5)), pt(92, trend(92)), { strokeDasharray: '6,4' }),
            spline('gdp', 'Real GDP', COLOR.gdp, big),
            spline('gdp-stable', '', COLOR.alt, small, { strokeDasharray: '2,4' }),
        ],
        labels: [
            text('trend-name', 26, 22, 'Long-term trend'),
            text('stable-name', 76, 30, 'Smaller fluctuations', { color: COLOR.alt }),
        ],
        arrows: xs.map((x, i) => {
            const from = big[i + 1], to = small[i + 1];
            const dir = Math.sign(to.y - from.y);
            return arrow(`damp-${i + 1}`, pt(x, from.y + dir * 1.5), pt(x, to.y - dir * 1.5));
        }),
    });
})();

// Tragakes Fig 8.5b
const fasterGrowth = (() => {
    const cross = pt(44, 40);
    return tpl({
        id: 'macro-faster-potential-growth',
        name: 'Faster growth of potential output',
        description: 'Long-term economic growth is an increase in potential output over time; a steeper trend line means faster growth.',
        topic: TOPIC,
        keywords: ['economic growth', 'potential output', 'long-term growth', 'trend growth', 'macroeconomic objectives'],
    }, {
        axes: AXES.cycle,
        curves: [
            segment('potential', 'Potential output', COLOR.lras, pt(8, 22), pt(80, 58)),
            segment('potential-faster', 'Faster growth', COLOR.gdp, pt(cross.x - 20, cross.y - 20), pt(cross.x + 32, cross.y + 32), { strokeDasharray: '6,4' }),
        ],
        arrows: [arrow('faster', pt(70, 54.5), pt(70, 64.5))],
    });
})();

export const BUSINESS_CYCLE_TEMPLATES: DiagramTemplate[] = [cycle, outputGaps, smoothing, fasterGrowth];
