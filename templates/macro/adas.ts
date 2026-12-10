// Aggregate demand and aggregate supply, the monetarist/new classical model
// (Tragakes ch 9, Fig 9.1 to 9.9a).
import type { DiagramTemplate } from '../types';
import {
    AXES, adCurve, adLine, brace, lrasCurve, meet, point, pt, shifted, shiftArrow,
    srasCurve, srasLine, tpl, xMark, xOf,
} from './helpers';

const AD_TOPIC = 'Aggregate demand';
const AS_TOPIC = 'Aggregate supply';
const EQ_TOPIC = 'Macroeconomic equilibrium';

const E = pt(50, 50);
const ad1 = adLine(E);
const sras1 = srasLine(E);

// Tragakes Fig 9.1a
const adCurveT = tpl({
    id: 'macro-ad-curve',
    name: 'The aggregate demand curve',
    description: 'The AD curve slopes downward: a lower average price level means a larger quantity of real GDP demanded.',
    topic: AD_TOPIC,
    keywords: ['aggregate demand', 'AD', 'downward sloping', 'wealth effect', 'interest rate effect', 'trade effect', 'C + I + G + (X - M)'],
}, {
    axes: AXES.adas,
    curves: [adCurve('ad', 'AD', ad1)],
});

// Tragakes Fig 9.1b
const adShifts = (() => {
    const ad2 = shifted(ad1, 15), ad3 = shifted(ad1, -15);
    return tpl({
        id: 'macro-ad-shifts',
        name: 'Shifts in aggregate demand',
        description: 'A change in any component of AD (C, I, G or X - M) other than the price level shifts the AD curve: right to AD2 for an increase, left to AD3 for a decrease.',
        topic: AD_TOPIC,
        keywords: ['aggregate demand', 'AD shift', 'increase in AD', 'decrease in AD', 'consumption', 'investment', 'government spending', 'net exports'],
    }, {
        axes: AXES.adas,
        curves: [adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2), adCurve('ad3', 'AD_3', ad3)],
        arrows: [shiftArrow('increase', ad1, ad2, 60), shiftArrow('decrease', ad1, ad3, 60)],
    });
})();

// Tragakes Fig 9.2a
const srasCurveT = tpl({
    id: 'macro-sras-curve',
    name: 'The short-run aggregate supply curve',
    description: 'The SRAS curve slopes upward: with wages and other resource prices fixed in the short run, firms supply more real output at a higher price level.',
    topic: AS_TOPIC,
    keywords: ['short-run aggregate supply', 'SRAS', 'upward sloping', 'sticky wages'],
}, {
    axes: AXES.adas,
    curves: [srasCurve('sras', 'SRAS', sras1)],
});

// Tragakes Fig 9.2b
const srasShifts = (() => {
    const s2 = shifted(sras1, 15), s3 = shifted(sras1, -15);
    return tpl({
        id: 'macro-sras-shifts',
        name: 'Shifts in short-run aggregate supply',
        description: 'Changes in wages, input prices, business taxes or subsidies, or supply shocks shift SRAS: right to SRAS2 for an increase, left to SRAS3 for a decrease.',
        topic: AS_TOPIC,
        keywords: ['SRAS shift', 'increase in SRAS', 'decrease in SRAS', 'wages', 'costs of production', 'supply shock', 'oil prices'],
    }, {
        axes: AXES.adas,
        curves: [srasCurve('sras1', 'SRAS_1', sras1), srasCurve('sras2', 'SRAS_2', s2), srasCurve('sras3', 'SRAS_3', s3)],
        arrows: [shiftArrow('increase', sras1, s2, 50), shiftArrow('decrease', sras1, s3, 50)],
    });
})();

// Tragakes Fig 9.3
const srEquilibrium = tpl({
    id: 'macro-sr-equilibrium',
    name: 'Short-run macroeconomic equilibrium',
    description: 'Short-run equilibrium is where AD meets SRAS; above PLe there is excess supply of real output and below it excess demand, pushing the price level back to PLe.',
    topic: EQ_TOPIC,
    keywords: ['short-run equilibrium', 'AD-AS', 'equilibrium price level', 'equilibrium real GDP', 'excess supply', 'excess demand'],
}, {
    axes: AXES.adas,
    curves: [
        adCurve('ad', 'AD', ad1),
        srasCurve('sras', 'SRAS', sras1),
    ],
    points: [
        point(E, { x: 'Y_e', y: 'PL_e' }),
        point(pt(xOf(sras1, 65), 65), { y: 'PL_1', drop: 'y', hide: true }),
        point(pt(xOf(ad1, 35), 35), { y: 'PL_2', drop: 'y', hide: true }),
    ],
    arrows: [
        brace('surplus', pt(xOf(ad1, 65) + 0.5, 65.6), pt(xOf(sras1, 65) - 0.5, 65.6), 'excess supply'),
        brace('shortage', pt(xOf(sras1, 35) + 0.5, 34.4), pt(xOf(ad1, 35) - 0.5, 34.4), 'excess demand', 'right'),
    ],
});

// Tragakes Fig 9.4a
const adChanges = (() => {
    const ad2 = shifted(ad1, 15), ad3 = shifted(ad1, -15);
    return tpl({
        id: 'macro-ad-changes-short-run',
        name: 'Changes in AD in the short run',
        description: 'With SRAS unchanged, an increase in AD raises both real GDP and the price level (Y2, PL2), and a decrease lowers both (Y3, PL3).',
        topic: EQ_TOPIC,
        keywords: ['increase in AD', 'decrease in AD', 'short-run equilibrium', 'AD shift', 'real GDP', 'price level', 'short-term growth'],
    }, {
        axes: AXES.adas,
        curves: [srasCurve('sras', 'SRAS', sras1), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2), adCurve('ad3', 'AD_3', ad3)],
        points: [
            point(E, { x: 'Y_1', y: 'PL_1' }),
            point(meet(ad2, sras1), { x: 'Y_2', y: 'PL_2' }),
            point(meet(ad3, sras1), { x: 'Y_3', y: 'PL_3' }),
        ],
        arrows: [shiftArrow('increase', ad1, ad2, 78), shiftArrow('decrease', ad1, ad3, 78)],
    });
})();

// Tragakes Fig 9.4b
const srasChanges = (() => {
    const s2 = shifted(sras1, 15), s3 = shifted(sras1, -15);
    return tpl({
        id: 'macro-sras-changes-short-run',
        name: 'Changes in SRAS in the short run',
        description: 'With AD unchanged, an increase in SRAS raises real GDP and lowers the price level (Y2, PL2), and a decrease lowers real GDP and raises the price level (Y3, PL3).',
        topic: EQ_TOPIC,
        keywords: ['increase in SRAS', 'decrease in SRAS', 'supply shock', 'stagflation', 'short-run equilibrium', 'costs of production'],
    }, {
        axes: AXES.adas,
        curves: [adCurve('ad', 'AD', ad1), srasCurve('sras1', 'SRAS_1', sras1), srasCurve('sras2', 'SRAS_2', s2), srasCurve('sras3', 'SRAS_3', s3)],
        points: [
            point(E, { x: 'Y_1', y: 'PL_1' }),
            point(meet(s2, ad1), { x: 'Y_2', y: 'PL_2' }),
            point(meet(s3, ad1), { x: 'Y_3', y: 'PL_3' }),
        ],
        arrows: [shiftArrow('increase', sras1, s2, 78), shiftArrow('decrease', sras1, s3, 78)],
    });
})();

// Tragakes Fig 9.5 and 9.6c (the same diagram)
const lrEquilibrium = tpl({
    id: 'macro-lr-equilibrium',
    name: 'Long-run equilibrium at full employment',
    description: 'In the monetarist/new classical model the economy is in long-run equilibrium where AD, SRAS and the vertical LRAS meet, at potential (full employment) output Yf.',
    topic: EQ_TOPIC,
    keywords: ['long-run equilibrium', 'LRAS', 'full employment', 'potential output', 'monetarist', 'new classical', 'natural rate of unemployment'],
}, {
    axes: AXES.adas,
    curves: [lrasCurve('lras', 'LRAS', 50), adCurve('ad', 'AD', ad1), srasCurve('sras', 'SRAS', sras1)],
    points: [point(E, { x: 'Y_e = Y_f', y: 'PL_e', drop: 'y' })],
});

// Tragakes Fig 9.6a
const recessionaryGap = (() => {
    const e = pt(45, 50), yf = 62;
    return tpl({
        id: 'macro-recessionary-gap',
        name: 'Recessionary (deflationary) gap',
        description: 'Short-run equilibrium real GDP Ye is below potential output Yf, so there is a recessionary gap and unemployment is above its natural rate.',
        topic: EQ_TOPIC,
        keywords: ['recessionary gap', 'deflationary gap', 'output gap', 'recession', 'cyclical unemployment', 'LRAS', 'potential output'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', yf), adCurve('ad', 'AD', adLine(e)), srasCurve('sras', 'SRAS', srasLine(e))],
        points: [point(e, { x: 'Y_e', y: 'PL_e' }), xMark(yf, 'Y_f')],
        arrows: [brace('gap', pt(e.x, 4), pt(yf, 4), 'recessionary\ngap')],
    });
})();

// Tragakes Fig 9.6b
const inflationaryGap = (() => {
    const e = pt(57, 50), yf = 40;
    return tpl({
        id: 'macro-inflationary-gap',
        name: 'Inflationary gap',
        description: 'Short-run equilibrium real GDP Ye is above potential output Yf, so there is an inflationary gap and unemployment is below its natural rate.',
        topic: EQ_TOPIC,
        keywords: ['inflationary gap', 'output gap', 'overheating', 'boom', 'LRAS', 'potential output', 'demand-pull inflation'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', yf), adCurve('ad', 'AD', adLine(e)), srasCurve('sras', 'SRAS', srasLine(e))],
        points: [point(e, { x: 'Y_e', y: 'PL_e' }), xMark(yf, 'Y_f')],
        arrows: [brace('gap', pt(yf, 4), pt(e.x, 4), 'inflationary\ngap')],
    });
})();

// Tragakes Fig 9.7a
const cycleAd = (() => {
    const ad2 = shifted(ad1, -15), ad3 = shifted(ad1, 15);
    return tpl({
        id: 'macro-business-cycle-ad-changes',
        name: 'AD changes and the business cycle',
        description: 'Starting at full employment, a fall in AD to AD2 creates a recessionary gap (Y2) and a rise to AD3 creates an inflationary gap (Y3).',
        topic: EQ_TOPIC,
        keywords: ['business cycle', 'recessionary gap', 'inflationary gap', 'AD shift', 'LRAS', 'potential output'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', 50), srasCurve('sras', 'SRAS', sras1), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2), adCurve('ad3', 'AD_3', ad3)],
        points: [
            point(E, { x: 'Y_f', y: 'PL_1' }),
            point(meet(ad2, sras1), { x: 'Y_2', y: 'PL_2' }),
            point(meet(ad3, sras1), { x: 'Y_3', y: 'PL_3' }),
        ],
        arrows: [shiftArrow('fall', ad1, ad2, 80), shiftArrow('rise', ad1, ad3, 80)],
    });
})();

// Tragakes Fig 9.7b
const cycleSras = (() => {
    const s2 = shifted(sras1, -15), s3 = shifted(sras1, 15);
    return tpl({
        id: 'macro-business-cycle-sras-changes',
        name: 'SRAS changes and the business cycle',
        description: 'Starting at full employment, a fall in SRAS to SRAS2 causes recession with inflation (stagflation), and a rise to SRAS3 gives higher real GDP with a lower price level.',
        topic: EQ_TOPIC,
        keywords: ['stagflation', 'supply shock', 'SRAS shift', 'business cycle', 'LRAS', 'cost-push'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', 50), adCurve('ad', 'AD', ad1), srasCurve('sras1', 'SRAS_1', sras1), srasCurve('sras2', 'SRAS_2', s2), srasCurve('sras3', 'SRAS_3', s3)],
        points: [
            point(E, { x: 'Y_f', y: 'PL_1' }),
            point(meet(s2, ad1), { x: 'Y_2', y: 'PL_2' }),
            point(meet(s3, ad1), { x: 'Y_3', y: 'PL_3' }),
        ],
        arrows: [shiftArrow('fall', sras1, s2, 80), shiftArrow('rise', sras1, s3, 80)],
    });
})();

// Tragakes Fig 9.8a
const selfCorrectRecession = (() => {
    const a = pt(50, 62);
    const adA = adLine(a), srA = srasLine(a);
    const adB = shifted(adA, -15);
    const b = meet(adB, srA);
    const c = meet(adB, 50);
    const srC = srasLine(c);
    return tpl({
        id: 'macro-self-correction-recessionary-gap',
        name: 'Automatic adjustment from a recessionary gap',
        description: 'After AD falls (a to b), unemployment pushes wages down, SRAS shifts right and the economy returns to full employment at c with a lower price level.',
        topic: EQ_TOPIC,
        keywords: ['self-correction', 'automatic adjustment', 'recessionary gap', 'deflationary gap', 'monetarist', 'new classical', 'flexible wages', 'long run'],
    }, {
        axes: AXES.adas,
        curves: [
            lrasCurve('lras', 'LRAS', 50),
            srasCurve('sras1', 'SRAS_1', srA), srasCurve('sras2', 'SRAS_2', srC),
            adCurve('ad1', 'AD_1', adA), adCurve('ad2', 'AD_2', adB),
        ],
        points: [
            point(a, { label: 'a', pos: 'right', x: 'Y_f', y: 'PL_1' }),
            point(b, { label: 'b', pos: 'left', x: 'Y_2', y: 'PL_2' }),
            point(c, { label: 'c', pos: 'right', y: 'PL_3' }),
        ],
        arrows: [shiftArrow('ad-fall', adA, adB, 82), shiftArrow('sras-rise', srA, srC, 82)],
    });
})();

// Tragakes Fig 9.8b
const selfCorrectInflation = (() => {
    const a = pt(50, 38);
    const adA = adLine(a), srA = srasLine(a);
    const adB = shifted(adA, 15);
    const b = meet(adB, srA);
    const c = meet(adB, 50);
    const srC = srasLine(c);
    return tpl({
        id: 'macro-self-correction-inflationary-gap',
        name: 'Automatic adjustment from an inflationary gap',
        description: 'After AD rises (a to b), the tight labour market pushes wages up, SRAS shifts left and the economy returns to full employment at c with a higher price level.',
        topic: EQ_TOPIC,
        keywords: ['self-correction', 'automatic adjustment', 'inflationary gap', 'monetarist', 'new classical', 'wage increases', 'long run'],
    }, {
        axes: AXES.adas,
        curves: [
            lrasCurve('lras', 'LRAS', 50),
            srasCurve('sras1', 'SRAS_1', srA), srasCurve('sras2', 'SRAS_2', srC),
            adCurve('ad1', 'AD_1', adA), adCurve('ad2', 'AD_2', adB),
        ],
        points: [
            point(a, { label: 'a', pos: 'left', x: 'Y_f', y: 'PL_1' }),
            point(b, { label: 'b', pos: 'right', x: 'Y_2', y: 'PL_2' }),
            point(c, { label: 'c', pos: 'left', y: 'PL_3' }),
        ],
        arrows: [shiftArrow('ad-rise', adA, adB, 72), shiftArrow('sras-fall', srA, srC, 80)],
    });
})();

// Tragakes Fig 9.9a
const wageInflexibility = (() => {
    const a = pt(50, 62);
    const adA = adLine(a), srA = srasLine(a);
    const adB = shifted(adA, -15);
    const b = meet(adB, srA);
    const c = meet(adB, 50);
    const d = pt(xOf(adB, a.y), a.y);
    return tpl({
        id: 'macro-downward-wage-inflexibility',
        name: 'Downwardly inflexible wages and prices',
        description: 'If wages and prices do not fall after AD falls, SRAS does not shift to SRAS2 and the price level stays at PL1, so the economy moves to d with even lower real GDP.',
        topic: EQ_TOPIC,
        keywords: ['Keynesian', 'sticky wages', 'wage inflexibility', 'downward inflexibility', 'recessionary gap', 'unemployment'],
    }, {
        axes: AXES.adas,
        curves: [
            lrasCurve('lras', 'LRAS', 50),
            srasCurve('sras1', 'SRAS_1', srA), srasCurve('sras2', 'SRAS_2', srasLine(c), 14, 86, { strokeDasharray: '6,4' }),
            adCurve('ad1', 'AD_1', adA), adCurve('ad2', 'AD_2', adB),
        ],
        points: [
            point(a, { label: 'a', pos: 'right', x: 'Y_f', y: 'PL_1' }),
            point(b, { label: 'b', pos: 'right', y: 'PL_2' }),
            point(c, { label: 'c', pos: 'right', y: 'PL_3' }),
            point(d, { label: 'd', pos: 'top', x: 'Y_d' }),
        ],
        arrows: [shiftArrow('ad-fall', adA, adB, 82)],
    });
})();

export const ADAS_TEMPLATES: DiagramTemplate[] = [
    adCurveT, adShifts, srasCurveT, srasShifts, srEquilibrium, adChanges, srasChanges,
    lrEquilibrium, recessionaryGap, inflationaryGap, cycleAd, cycleSras,
    selfCorrectRecession, selfCorrectInflation, wageInflexibility,
];
