// The Keynesian AS model, the LRAS and comparisons of the two models
// (Tragakes ch 9, Fig 9.9b to 9.15; also covers Fig 10.10, 11.1b and 11.2).
import type { DiagramTemplate } from '../types';
import {
    AXES, COLOR, KAS, KAS_FE, KAS_HIGH, adCurve, adLine, arrow, dropX, kadCurve, kadLine, kasAt, kasCurve,
    kasMove, lineCurveX, lrasCurve, meet, point, pt, shiftArrow, span, srasCurve, srasLine, text, through,
    tpl, xTick, type Kas,
} from './helpers';

const AS_TOPIC = 'Aggregate supply';
const EQ_TOPIC = 'Macroeconomic equilibrium';

const FE = kasAt(KAS, KAS_FE);     // full employment output on the Keynesian AS
const HIGH = kasAt(KAS, KAS_HIGH); // beyond full employment, near the vertical section

/** Dashed drop line and Y_f label under a Keynesian AS's full employment point. */
const yfMarker = (id: string, k: Kas, label = 'Y_f') => {
    const p = kasAt(k, KAS_FE);
    return { curve: dropX(id, p.x, p.y), label: xTick(`${id}-label`, p.x, label) };
};

// Tragakes Fig 9.9b
const keynesFallInAd = (() => {
    const d = pt(40, KAS.y0);
    const ad1 = kadLine(FE), ad2 = kadLine(d);
    return tpl({
        id: 'macro-keynesian-fall-in-ad',
        name: 'Fall in AD in the Keynesian model',
        description: 'With wages and prices inflexible downward, a fall in AD moves the economy from full employment at a along the horizontal section to d, with large falls in real GDP and little change in the price level.',
        topic: EQ_TOPIC,
        keywords: ['Keynesian', 'Keynesian AS', 'fall in AD', 'recession', 'sticky wages', 'cyclical unemployment', 'horizontal section'],
    }, {
        axes: AXES.adas,
        curves: [kasCurve('as', 'Keynesian AS'), kadCurve('ad1', 'AD_1', ad1, FE.y), kadCurve('ad2', 'AD_2', ad2, d.y)],
        points: [
            point(FE, { label: 'a', pos: 'left', x: 'Y_f', y: 'PL_1' }),
            point(d, { label: 'd', pos: 'top-right', x: 'Y_2', y: 'PL_2' }),
        ],
        arrows: [shiftArrow('ad-fall', ad1, ad2, 55)],
    });
})();

// Tragakes Fig 9.10
const keynesianAs = (() => {
    const yf = yfMarker('yf', KAS);
    return tpl({
        id: 'macro-keynesian-as',
        name: 'The Keynesian aggregate supply curve',
        description: 'The Keynesian AS curve is horizontal at low output (I), slopes upward as output nears full employment (II), and becomes vertical at the maximum output the economy can produce (III).',
        topic: AS_TOPIC,
        keywords: ['Keynesian AS', 'Keynesian aggregate supply', 'three sections', 'horizontal', 'vertical', 'spare capacity', 'full employment', 'J-shaped'],
    }, {
        axes: AXES.adas,
        curves: [kasCurve('as', 'Keynesian AS'), yf.curve, dropX('ymax', KAS.xmax, KAS.yv)],
        labels: [
            yf.label,
            xTick('ymax-label', KAS.xmax + 1.5, 'Y_{max}'),
            text('section-1', KAS.knee / 2, 19, 'Section I'),
            text('section-2', 57, 42, 'Section II'),
            text('section-3', KAS.xmax + 12, (KAS.yv + KAS.top) / 2 - 1, 'Section III'),
        ],
        arrows: [
            span('span-1', pt(0.8, 24), pt(KAS.knee, 24)),
            span('span-3', pt(KAS.xmax + 3.5, KAS.yv), pt(KAS.xmax + 3.5, KAS.top)),
        ],
    });
})();

// Tragakes Fig 9.11a
const keynesRecessionaryGap = (() => {
    const e = pt(35, KAS.y0);
    const yf = yfMarker('yf', KAS);
    return tpl({
        id: 'macro-keynesian-recessionary-gap',
        name: 'Recessionary gap in the Keynesian model',
        description: 'AD meets the Keynesian AS on its horizontal section, so equilibrium real GDP Ye is well below full employment output Yf: a recessionary (deflationary) gap with high unemployment.',
        topic: EQ_TOPIC,
        keywords: ['Keynesian', 'recessionary gap', 'deflationary gap', 'spare capacity', 'unemployment equilibrium', 'Keynesian AS'],
    }, {
        axes: AXES.adas,
        curves: [kasCurve('as', 'Keynesian AS'), kadCurve('ad', 'AD', kadLine(e), e.y, 12), yf.curve],
        points: [point(e, { x: 'Y_e', y: 'PL_e' })],
        labels: [yf.label],
        arrows: [span('gap', pt(e.x, 8), pt(FE.x, 8), 'recessionary gap')],
    });
})();

// Tragakes Fig 9.11b
const keynesInflationaryGap = (() => {
    const yf = yfMarker('yf', KAS);
    return tpl({
        id: 'macro-keynesian-inflationary-gap',
        name: 'Inflationary gap in the Keynesian model',
        description: 'AD meets the Keynesian AS on its steep upward section beyond full employment output Yf, so real GDP Ye is above Yf and the price level is high: an inflationary gap.',
        topic: EQ_TOPIC,
        keywords: ['Keynesian', 'inflationary gap', 'overheating', 'Keynesian AS', 'demand-pull inflation'],
    }, {
        axes: AXES.adas,
        curves: [kasCurve('as', 'Keynesian AS'), kadCurve('ad', 'AD', kadLine(HIGH), HIGH.y), yf.curve],
        points: [point(HIGH, { x: 'Y_e', y: 'PL_e' })],
        labels: [yf.label],
        arrows: [span('gap', pt(FE.x, 9), pt(HIGH.x, 9), 'inflationary gap')],
    });
})();

// Tragakes Fig 9.11c
const keynesFullEmployment = tpl({
    id: 'macro-keynesian-full-employment',
    name: 'Full employment equilibrium in the Keynesian model',
    description: 'AD meets the Keynesian AS at full employment output, so equilibrium real GDP equals Yf and there is no output gap.',
    topic: EQ_TOPIC,
    keywords: ['Keynesian', 'full employment equilibrium', 'potential output', 'Keynesian AS', 'no output gap'],
}, {
    axes: AXES.adas,
    curves: [kasCurve('as', 'Keynesian AS'), kadCurve('ad', 'AD', kadLine(FE), FE.y)],
    points: [point(FE, { x: 'Y_e = Y_f', y: 'PL_e' })],
});

// Tragakes Fig 9.13a and 11.2a
const lrasIncrease = tpl({
    id: 'macro-lras-increase',
    name: 'Increase in LRAS (long-term growth)',
    description: 'An increase in the quantity or quality of factors of production raises potential output from Yf1 to Yf2, shifting the vertical LRAS curve to the right.',
    topic: AS_TOPIC,
    keywords: ['LRAS shift', 'long-run aggregate supply', 'economic growth', 'potential output', 'supply-side', 'production possibilities', 'monetarist'],
}, {
    axes: AXES.adas,
    curves: [lrasCurve('lras1', 'LRAS_1', 38), lrasCurve('lras2', 'LRAS_2', 62)],
    labels: [xTick('yf1', 38, 'Y_{f1}'), xTick('yf2', 62, 'Y_{f2}')],
    arrows: [shiftArrow('growth', 38, 62, 50)],
});

// Tragakes Fig 9.13b and 11.2b
const keynesAsIncrease = (() => {
    const as1 = kasMove(KAS, -20);
    const as2: Kas = { ...KAS, start: as1.knee };
    const m1 = yfMarker('yf1', as1, 'Y_{f1}'), m2 = yfMarker('yf2', as2, 'Y_{f2}');
    return tpl({
        id: 'macro-keynesian-as-increase',
        name: 'Increase in Keynesian AS (long-term growth)',
        description: 'Growth in the quantity or quality of resources raises full employment output from Yf1 to Yf2, shifting the curved and vertical sections of the Keynesian AS to the right.',
        topic: AS_TOPIC,
        keywords: ['Keynesian AS', 'AS shift', 'economic growth', 'potential output', 'supply-side', 'long-term growth'],
    }, {
        axes: AXES.adas,
        curves: [kasCurve('as1', 'AS_1', as1), kasCurve('as2', 'AS_2', as2), m1.curve, m2.curve],
        labels: [m1.label, m2.label],
        arrows: [shiftArrow('growth', as1.xmax, as2.xmax, 75)],
    });
})();

// Tragakes Fig 9.14a
const monetaristSummary = (() => {
    const a = pt(50, 50);
    const ad1 = adLine(a), sras = srasLine(a);
    const ad2 = through(pt(35, 50), ad1.m), ad3 = through(pt(65, 50), ad1.m);
    const b = meet(ad2, sras), c = meet(ad3, sras);
    return tpl({
        id: 'macro-gaps-monetarist-model',
        name: 'Output gaps in the monetarist/new classical model',
        description: 'Equilibrium at a is at full employment on the LRAS; at b there is a deflationary gap and at c an inflationary gap; long-term growth shifts LRAS to the right.',
        topic: EQ_TOPIC,
        keywords: ['monetarist', 'new classical', 'LRAS', 'deflationary gap', 'recessionary gap', 'inflationary gap', 'economic growth', 'model comparison'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', 50), srasCurve('sras', 'SRAS', sras), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2), adCurve('ad3', 'AD_3', ad3)],
        points: [
            point(a, { label: 'a', pos: 'right', dotted: false }),
            point(b, { label: 'b', pos: 'top', dotted: false }),
            point(c, { label: 'c', pos: 'top', dotted: false }),
        ],
        labels: [
            xTick('yf', 50, 'Y_f'),
            text('deflationary', 25, 36, 'deflationary gap'),
            text('inflationary', 75, 60, 'inflationary gap'),
        ],
        arrows: [arrow('growth', pt(53.5, 80), pt(62, 80), { label: 'economic growth' })],
    });
})();

// Tragakes Fig 9.14b
const keynesianSummary = (() => {
    const b = pt(35, KAS.y0);
    const yf = yfMarker('yf', KAS);
    return tpl({
        id: 'macro-gaps-keynesian-model',
        name: 'Output gaps in the Keynesian model',
        description: 'Equilibrium at a is at full employment output; at b, on the horizontal section, there is a deflationary gap, and at c an inflationary gap; growth shifts the AS to the right.',
        topic: EQ_TOPIC,
        keywords: ['Keynesian', 'Keynesian AS', 'deflationary gap', 'recessionary gap', 'inflationary gap', 'economic growth', 'model comparison'],
    }, {
        axes: AXES.adas,
        curves: [
            kasCurve('as', 'Keynesian AS'),
            kadCurve('ad1', 'AD_1', kadLine(FE), FE.y),
            kadCurve('ad2', 'AD_2', kadLine(b), b.y),
            kadCurve('ad3', 'AD_3', kadLine(HIGH), HIGH.y),
            yf.curve,
        ],
        points: [
            point(FE, { label: 'a', pos: 'left', dotted: false }),
            point(b, { label: 'b', pos: 'top-right', dotted: false }),
            point(HIGH, { label: 'c', pos: 'left', dotted: false }),
        ],
        labels: [
            yf.label,
            text('deflationary', 18, 23, 'deflationary gap'),
            text('inflationary', 89, 45, 'inflationary gap'),
        ],
        arrows: [arrow('growth', pt(KAS.xmax + 3.5, 80), pt(KAS.xmax + 13, 80), { label: 'economic growth' })],
    });
})();

// Tragakes Fig 9.15a
const adRiseAtLras = (() => {
    const m = -1.2;
    const ads = [35, 55, 75].map(y => through(pt(50, y), m));
    return tpl({
        id: 'macro-ad-increase-monetarist',
        name: 'Increases in AD with a vertical LRAS',
        description: 'In the long run of the monetarist/new classical model, increases in AD only raise the price level, since real GDP stays at potential output on the vertical LRAS.',
        topic: EQ_TOPIC,
        keywords: ['monetarist', 'new classical', 'LRAS', 'increase in AD', 'inflation', 'long run', 'price level'],
    }, {
        axes: AXES.adas,
        curves: [
            lrasCurve('lras', 'LRAS', 50),
            ...ads.map((l, i) => lineCurveX(`ad${i + 1}`, `AD_${i + 1}`, COLOR.ad, l, 34, 72)),
        ],
        points: ads.map((l, i) => point(meet(l, 50), { y: `PL_${i + 1}`, ...(i === 0 ? { x: 'Y_f' } : {}) })),
        arrows: [shiftArrow('rise-1', ads[0], ads[1], 28), shiftArrow('rise-2', ads[1], ads[2], 48)],
    });
})();

// Tragakes Fig 9.15b, 10.10 and 11.1b
const keynesAdIncreases = (() => {
    const pts = [pt(25, KAS.y0), pt(40, KAS.y0), pt(KAS.knee, KAS.y0), FE];
    const ads = pts.map(p => kadLine(p));
    const xl = ['Y_1', 'Y_2', 'Y_3', 'Y_f'];
    return tpl({
        id: 'macro-keynesian-ad-increases',
        name: 'Increases in AD in the Keynesian model',
        description: 'On the horizontal section of the Keynesian AS, rising AD increases real GDP with no inflation; nearer full employment it raises both real GDP and the price level.',
        topic: EQ_TOPIC,
        keywords: ['Keynesian', 'Keynesian AS', 'increase in AD', 'spare capacity', 'unemployment', 'inflation', 'short-term growth'],
    }, {
        axes: AXES.adas,
        curves: [kasCurve('as', 'Keynesian AS'), ...ads.map((l, i) => kadCurve(`ad${i + 1}`, `AD_${i + 1}`, l, pts[i].y))],
        points: pts.map((p, i) => point(p, { x: xl[i], ...(i === 0 ? { y: 'PL_1' } : i === 3 ? { y: 'PL_2' } : {}) })),
        arrows: ads.slice(1).map((l, i) => shiftArrow(`rise-${i + 1}`, ads[i], l, 50)),
    });
})();

export const KEYNESIAN_TEMPLATES: DiagramTemplate[] = [
    keynesFallInAd, keynesianAs, keynesRecessionaryGap, keynesInflationaryGap, keynesFullEmployment,
    lrasIncrease, keynesAsIncrease, monetaristSummary, keynesianSummary, adRiseAtLras, keynesAdIncreases,
];
