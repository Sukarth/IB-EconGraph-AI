// Macroeconomic objectives: unemployment, inflation, the Phillips curve and
// economic growth (Tragakes ch 10 and 11).
// Covered elsewhere: Fig 10.3b is macro-keynesian-fall-in-ad, Fig 10.10 and
// 11.1b are macro-keynesian-ad-increases, Fig 11.1a is
// macro-ad-changes-short-run, Fig 11.2 is macro-lras-increase and
// macro-keynesian-as-increase, Fig 11.4 is the intro unit's PPC growth figure.
import type { DiagramTemplate } from '../types';
import {
    AXES, COLOR, KAS, KAS_FE, KAS_HIGH, adCurve, adLine, arrow, brace, horizontal, kadCurve, kadLine, kasAt, kasCurve,
    kasMove, lineCurve, lrasCurve, meet, point, pt, shifted, shiftArrow, spline, srasCurve, srasLine,
    text, through, tpl, vertical, xMark, xOf, type Kas,
} from './helpers';
import type { Point } from '../../types';

const U_TOPIC = 'Unemployment';
const I_TOPIC = 'Inflation';
const PC_TOPIC = 'Phillips curve';
const G_TOPIC = 'Economic growth';

const FE = kasAt(KAS, KAS_FE);
const HIGH = kasAt(KAS, KAS_HIGH);

// ---------------------------------------------------------------------------
// Unemployment
// ---------------------------------------------------------------------------

// Tragakes Fig 10.1a
const fallingLabourDemand = (() => {
    const e1 = pt(55, 55);
    const s = srasLine(e1), d1 = adLine(e1), d2 = shifted(d1, -15);
    return tpl({
        id: 'macro-structural-unemployment-labour-demand',
        name: 'Structural unemployment: falling demand for labour',
        description: 'A fall in demand for a type of labour (from changing technology or demand patterns) shifts DL left; if the wage stays at W1 only Q3 workers are hired, and Q1 - Q3 are structurally unemployed.',
        topic: U_TOPIC,
        keywords: ['structural unemployment', 'labour market', 'demand for labour', 'skills mismatch', 'technology', 'wage rigidity'],
    }, {
        axes: AXES.labour,
        curves: [srasCurve('sl', 'S_L', s), adCurve('dl1', 'D_L1', d1), adCurve('dl2', 'D_L2', d2)],
        points: [
            point(e1, { x: 'Q_1', y: 'W_1' }),
            point(meet(d2, s), { x: 'Q_2', y: 'W_2' }),
            point(pt(xOf(d2, e1.y), e1.y), { x: 'Q_3', drop: 'x', hide: true }),
        ],
        arrows: [shiftArrow('fall', d1, d2, 78)],
    });
})();

// Tragakes Fig 10.1b
const minimumWage = (() => {
    const e = pt(50, 45), wm = 65;
    const s = srasLine(e), d = adLine(e, -1);
    const qd = pt(xOf(d, wm), wm), qs = pt(xOf(s, wm), wm);
    return tpl({
        id: 'macro-minimum-wage-unemployment',
        name: 'Minimum wage and unemployment',
        description: 'A minimum wage (or union wage) above the equilibrium wage raises the quantity of labour supplied to Qs and cuts the quantity demanded to Qd, creating a labour surplus: unemployment.',
        topic: U_TOPIC,
        keywords: ['minimum wage', 'labour union', 'structural unemployment', 'labour surplus', 'price floor', 'labour market rigidities'],
    }, {
        axes: AXES.labour,
        curves: [
            srasCurve('sl', 'S_L', s),
            adCurve('dl', 'D_L', d),
            horizontal('wmin', 'Minimum wage', COLOR.floor, wm, 0, 76),
        ],
        points: [
            point(e, { x: 'Q_e', y: 'W_e' }),
            point(qd, { x: 'Q_d', y: 'W_min' }),
            point(qs, { x: 'Q_s', drop: 'x' }),
        ],
        arrows: [brace('surplus', pt(qd.x, wm + 1.5), pt(qs.x, wm + 1.5), 'labour surplus\n= unemployment')],
    });
})();

// Tragakes Fig 10.1c
const labourRigidities = (() => {
    const e1 = pt(55, 45);
    const d = adLine(e1), s1 = srasLine(e1, 1), s2 = shifted(s1, -15);
    return tpl({
        id: 'macro-structural-unemployment-rigidities',
        name: 'Labour market rigidities raise costs',
        description: 'Labour market rigidities raise firms\' costs of production, shifting supply left; output falls from Q1 to Q2 and firms hire fewer workers.',
        topic: U_TOPIC,
        keywords: ['structural unemployment', 'labour market rigidities', 'costs of production', 'supply shift', 'employment protection'],
    }, {
        axes: AXES.product,
        curves: [adCurve('d', 'D', d), srasCurve('s1', 'S_1', s1, 10, 80), srasCurve('s2', 'S_2', s2, 10, 80)],
        points: [point(e1, { x: 'Q_1', y: 'P_1' }), point(meet(s2, d), { x: 'Q_2', y: 'P_2' })],
        arrows: [shiftArrow('rise-in-costs', s1, s2, 70)],
    });
})();

// Tragakes Fig 10.3a
const cyclicalUnemployment = (() => {
    const e1 = pt(50, 50);
    const ad1 = adLine(e1), sras = srasLine(e1), ad2 = shifted(ad1, -15);
    return tpl({
        id: 'macro-cyclical-unemployment',
        name: 'Cyclical (demand-deficient) unemployment',
        description: 'A fall in AD moves the economy from full employment output Yf to Y2, below potential output; the recessionary gap causes cyclical unemployment.',
        topic: U_TOPIC,
        keywords: ['cyclical unemployment', 'demand-deficient unemployment', 'recession', 'fall in AD', 'recessionary gap'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', 50), srasCurve('sras', 'SRAS', sras), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2)],
        points: [point(e1, { x: 'Y_f', y: 'PL_1' }), point(meet(ad2, sras), { x: 'Y_2', y: 'PL_2' })],
        arrows: [shiftArrow('fall', ad1, ad2, 80)],
    });
})();

// Tragakes Fig 10.4
const unemploymentTypes = (() => {
    const e = pt(50, 50);
    return tpl({
        id: 'macro-unemployment-and-output-gaps',
        name: 'Types of unemployment in the AD-AS model',
        description: 'At potential output Yf unemployment equals the natural rate (structural, frictional and seasonal); below Yf there is also cyclical unemployment, and above Yf unemployment is below the natural rate.',
        topic: U_TOPIC,
        keywords: ['natural rate of unemployment', 'NRU', 'NAIRU', 'cyclical unemployment', 'structural unemployment', 'frictional unemployment', 'seasonal unemployment', 'output gap', 'recessionary gap', 'inflationary gap'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', 50), adCurve('ad', 'AD', adLine(e), 86, 24), srasCurve('sras', 'SRAS', srasLine(e), 24, 86)],
        points: [xMark(50, 'Y_f')],
        labels: [text('natural', 14, 72, 'At Y_f:\nunemployment =\nnatural rate')],
        arrows: [
            brace('below', pt(1, 3), pt(48.5, 3), 'recessionary gap:\nunemployment > natural rate'),
            brace('above', pt(51.5, 3), pt(99, 3), 'inflationary gap:\nunemployment < natural rate'),
        ],
    });
})();

// ---------------------------------------------------------------------------
// Inflation and deflation
// ---------------------------------------------------------------------------

// Tragakes Fig 10.5a
const demandPull = (() => {
    const e1 = pt(50, 45);
    const ad1 = adLine(e1), sras = srasLine(e1), ad2 = shifted(ad1, 15);
    return tpl({
        id: 'macro-demand-pull-inflation',
        name: 'Demand-pull inflation',
        description: 'An increase in AD beyond potential output pulls up the price level from PL1 to PL2 as real GDP rises above Yf.',
        topic: I_TOPIC,
        keywords: ['demand-pull inflation', 'increase in AD', 'inflationary gap', 'inflation', 'price level'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', 50), srasCurve('sras', 'SRAS', sras), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2)],
        points: [point(e1, { x: 'Y_f', y: 'PL_1' }), point(meet(ad2, sras), { x: 'Y_2', y: 'PL_2' })],
        arrows: [shiftArrow('rise', ad1, ad2, 76)],
    });
})();

// Tragakes Fig 10.5b
const demandPullKeynes = (() => {
    const ad1 = kadLine(FE), ad2 = kadLine(HIGH);
    return tpl({
        id: 'macro-demand-pull-inflation-keynesian',
        name: 'Demand-pull inflation in the Keynesian model',
        description: 'Near full employment the Keynesian AS is steep, so an increase in AD raises the price level from PL1 to PL2 with only a small rise in real GDP.',
        topic: I_TOPIC,
        keywords: ['demand-pull inflation', 'Keynesian', 'Keynesian AS', 'increase in AD', 'inflationary gap'],
    }, {
        axes: AXES.adas,
        curves: [kasCurve('as', 'Keynesian AS'), kadCurve('ad1', 'AD_1', ad1, FE.y), kadCurve('ad2', 'AD_2', ad2, HIGH.y)],
        points: [point(FE, { x: 'Y_f', y: 'PL_1' }), point(HIGH, { x: 'Y_2', y: 'PL_2' })],
        arrows: [shiftArrow('rise', ad1, ad2, 60)],
    });
})();

// Tragakes Fig 10.6
const costPush = (() => {
    const e1 = pt(50, 45);
    const ad = adLine(e1), s1 = srasLine(e1), s2 = shifted(s1, -15);
    return tpl({
        id: 'macro-cost-push-inflation',
        name: 'Cost-push inflation',
        description: 'Higher costs of production (wages, oil or other input prices) shift SRAS left, raising the price level from PL1 to PL2 while real GDP falls: stagflation.',
        topic: I_TOPIC,
        keywords: ['cost-push inflation', 'decrease in SRAS', 'stagflation', 'supply shock', 'oil prices', 'wages', 'inflation'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', 50), adCurve('ad', 'AD', ad), srasCurve('sras1', 'SRAS_1', s1), srasCurve('sras2', 'SRAS_2', s2)],
        points: [point(e1, { x: 'Y_f', y: 'PL_1' }), point(meet(s2, ad), { x: 'Y_2', y: 'PL_2' })],
        arrows: [shiftArrow('fall', s1, s2, 76)],
    });
})();

// Tragakes Fig 10.8a
const deflationAd = (() => {
    const e1 = pt(55, 55);
    const ad1 = adLine(e1), sras = srasLine(e1), ad2 = shifted(ad1, -15);
    return tpl({
        id: 'macro-deflation-falling-ad',
        name: 'Deflation from falling AD',
        description: 'A fall in AD lowers both the price level (PL1 to PL2) and real GDP (Y1 to Y2): deflation that comes with recession and rising unemployment.',
        topic: I_TOPIC,
        keywords: ['deflation', 'falling AD', 'bad deflation', 'recession', 'price level'],
    }, {
        axes: AXES.adas,
        curves: [srasCurve('sras', 'SRAS', sras), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2)],
        points: [point(e1, { x: 'Y_1', y: 'PL_1' }), point(meet(ad2, sras), { x: 'Y_2', y: 'PL_2' })],
        arrows: [shiftArrow('fall', ad1, ad2, 80)],
    });
})();

// Tragakes Fig 10.8b
const deflationSras = (() => {
    const e1 = pt(50, 55);
    const ad = adLine(e1), s1 = srasLine(e1), s2 = shifted(s1, 15);
    return tpl({
        id: 'macro-deflation-rising-sras',
        name: 'Deflation from rising SRAS',
        description: 'An increase in SRAS (lower costs or higher productivity) lowers the price level from PL1 to PL2 while real GDP rises from Y1 to Y2.',
        topic: I_TOPIC,
        keywords: ['deflation', 'increase in SRAS', 'good deflation', 'productivity', 'lower costs'],
    }, {
        axes: AXES.adas,
        curves: [adCurve('ad', 'AD', ad), srasCurve('sras1', 'SRAS_1', s1), srasCurve('sras2', 'SRAS_2', s2)],
        points: [point(e1, { x: 'Y_1', y: 'PL_1' }), point(meet(s2, ad), { x: 'Y_2', y: 'PL_2' })],
        arrows: [shiftArrow('rise', s1, s2, 80)],
    });
})();

// Tragakes Fig 10.9
const deflationarySpiral = (() => {
    const e1 = pt(60, 60);
    const sras = srasLine(e1);
    const ads = [0, -12, -24].map(dx => shifted(adLine(e1), dx));
    return tpl({
        id: 'macro-deflationary-spiral',
        name: 'Deflationary spiral',
        description: 'Falling prices lead consumers to delay spending, so AD keeps falling, pushing the price level and real GDP lower and lower.',
        topic: I_TOPIC,
        keywords: ['deflationary spiral', 'deflation', 'falling AD', 'delayed spending', 'recession'],
    }, {
        axes: AXES.adas,
        curves: [srasCurve('sras', 'SRAS', sras), ...ads.map((l, i) => adCurve(`ad${i + 1}`, `AD_${i + 1}`, l))],
        points: ads.map((l, i) => point(meet(l, sras), { x: `Y_${i + 1}`, y: `PL_${i + 1}` })),
        arrows: [shiftArrow('fall-1', ads[0], ads[1], 80), shiftArrow('fall-2', ads[1], ads[2], 80)],
    });
})();

// ---------------------------------------------------------------------------
// Phillips curves (HL)
// ---------------------------------------------------------------------------

// Tragakes Fig 10.11a
const srpc = (() => {
    const d = pt(20, 62), c = pt(27, 48), b = pt(37, 36), a = pt(52, 27);
    return tpl({
        id: 'macro-short-run-phillips-curve',
        name: 'The short-run Phillips curve',
        description: 'The short-run Phillips curve shows a trade-off between inflation and unemployment: moving from a to d, lower unemployment comes with higher inflation; points like e are not attainable.',
        topic: PC_TOPIC,
        hl: true,
        keywords: ['Phillips curve', 'SRPC', 'short-run Phillips curve', 'inflation', 'unemployment', 'trade-off'],
    }, {
        axes: AXES.phillips,
        curves: [spline('srpc', 'SRPC', COLOR.pc, [pt(14, 88), d, c, b, a, pt(85, 18)])],
        points: [
            point(a, { label: 'a', dotted: false }),
            point(b, { label: 'b', dotted: false }),
            point(c, { label: 'c', dotted: false }),
            point(d, { label: 'd', dotted: false }),
            point(pt(27, 30), { label: 'e', pos: 'bottom-left', dotted: false }),
        ],
    });
})();

// Tragakes Fig 10.11b
const srpcAdAs = (() => {
    const sras = srasLine(pt(20, 15));
    const xs = [25, 35, 47, 62];
    const eqs = xs.map(x => pt(x, sras.m * x + sras.c));
    const ads = eqs.map(p => adLine(p));
    return tpl({
        id: 'macro-phillips-curve-ad-as',
        name: 'The Phillips curve in the AD-AS model',
        description: 'Successive increases in AD move the economy up along the SRAS (a to d): real GDP rises and unemployment falls, while the price level rises ever faster.',
        topic: PC_TOPIC,
        hl: true,
        keywords: ['Phillips curve', 'AD-AS', 'increase in AD', 'SRAS', 'inflation', 'unemployment', 'trade-off'],
    }, {
        axes: AXES.adas,
        curves: [
            srasCurve('sras', 'SRAS', sras, 8, 90),
            ...ads.map((l, i) => lineCurve(`ad${i + 1}`, `AD_${i + 1}`, COLOR.ad, l, Math.min(eqs[i].y + 25, 95), Math.max(eqs[i].y - 25, 7))),
        ],
        points: eqs.map((p, i) => point(p, { label: 'abcd'[i], pos: 'right', x: `Y_${i + 1}`, y: `PL_${i + 1}` })),
        arrows: ads.slice(1).map((l, i) => shiftArrow(`rise-${i + 1}`, ads[i], l, eqs[i + 1].y + 2.5, 1.5)),
    });
})();

// Tragakes Fig 10.12a
const pcShifts = (() => {
    const base = [pt(12, 70), pt(20, 40), pt(32, 24), pt(50, 14), pt(72, 9)];
    const curves = [0, 9, 18].map(k => base.map(p => pt(p.x + k, p.y + k)));
    return tpl({
        id: 'macro-phillips-curve-shifts',
        name: 'Outward shifts of the Phillips curve',
        description: 'Repeated falls in SRAS (stagflation) shift the short-run Phillips curve outward, so both inflation and unemployment rise (a to b to c).',
        topic: PC_TOPIC,
        hl: true,
        keywords: ['Phillips curve shift', 'SRPC', 'stagflation', 'supply shock', 'inflation', 'unemployment'],
    }, {
        axes: AXES.phillips,
        curves: curves.map((pts, i) => spline(`srpc${i + 1}`, `SRPC_${i + 1}`, COLOR.pc, pts)),
        points: curves.map((pts, i) => point(pts[2], { label: 'abc'[i], dotted: false })),
        arrows: [0, 1].map(i => {
            const from = curves[i][1], to = curves[i + 1][1];
            return arrow(`shift-${i + 1}`, pt(from.x + 1.5, from.y + 1.5), pt(to.x - 1.5, to.y - 1.5));
        }),
    });
})();

// Tragakes Fig 10.12b
const stagflation = (() => {
    const e1 = pt(60, 40);
    const ad = adLine(e1);
    const sras = [0, -10, -20].map(dx => shifted(srasLine(e1), dx));
    return tpl({
        id: 'macro-stagflation-falling-sras',
        name: 'Stagflation from repeated falls in SRAS',
        description: 'Each fall in SRAS raises the price level and lowers real GDP (a to b to c), so inflation and unemployment rise together.',
        topic: PC_TOPIC,
        hl: true,
        keywords: ['stagflation', 'decrease in SRAS', 'supply shock', 'cost-push', 'Phillips curve shift'],
    }, {
        axes: AXES.adas,
        curves: [adCurve('ad', 'AD', ad), ...sras.map((l, i) => srasCurve(`sras${i + 1}`, `SRAS_${i + 1}`, l))],
        points: sras.map((l, i) => point(meet(l, ad), { label: 'abc'[i], pos: 'right', x: `Y_${i + 1}`, y: `PL_${i + 1}` })),
        arrows: [shiftArrow('fall-1', sras[0], sras[1], 80), shiftArrow('fall-2', sras[1], sras[2], 80)],
    });
})();

// Tragakes Fig 10.13a
const lrpc = (() => {
    const shift = (p: Point) => pt(p.x + 16, p.y + 12);
    const b = pt(24, 42), a = pt(40, 30);
    const k1 = [pt(12, 80), pt(18, 56), b, a, pt(60, 23), pt(82, 19)];
    const k2 = k1.map(shift);
    const c = shift(b);
    return tpl({
        id: 'macro-long-run-phillips-curve',
        name: 'Short-run and long-run Phillips curves',
        description: 'Expansionary policy moves the economy from a to b along SRPC1, but as inflation expectations adjust SRPC shifts up and unemployment returns to its natural rate at c on the vertical LRPC.',
        topic: PC_TOPIC,
        hl: true,
        keywords: ['long-run Phillips curve', 'LRPC', 'SRPC', 'natural rate of unemployment', 'NRU', 'NAIRU', 'expectations', 'expectations-augmented', 'monetarist'],
    }, {
        axes: AXES.phillips,
        curves: [
            vertical('lrpc', 'LRPC', COLOR.lras, a.x, 0, 92),
            spline('srpc1', 'SRPC_1', COLOR.pc, k1),
            spline('srpc2', 'SRPC_2', COLOR.pc, k2),
        ],
        points: [
            point(a, { label: 'a', pos: 'bottom-right', x: '5%', y: '5%' }),
            point(b, { label: 'b', pos: 'bottom-left', x: '3%', y: '7%' }),
            point(c, { label: 'c', pos: 'right', y: '9%' }),
        ],
        labels: [text('nru', a.x + 15.5, 8, 'natural rate of\nunemployment = 5%')],
        arrows: [arrow('shift', pt(k1[4].x + 1.6, k1[4].y + 1.2), pt(k2[4].x - 1.6, k2[4].y - 1.2))],
    });
})();

// Tragakes Fig 10.13b
const lrpcAdAs = (() => {
    const a = pt(50, 35);
    const ad1 = adLine(a), s1 = srasLine(a), ad2 = shifted(ad1, 15);
    const b = meet(ad2, s1), c = meet(ad2, 50);
    const s2 = srasLine(c);
    return tpl({
        id: 'macro-long-run-phillips-curve-ad-as',
        name: 'The long-run Phillips curve in the AD-AS model',
        description: 'An increase in AD takes real GDP above Yf (a to b); wages then rise, SRAS shifts left and output returns to Yf at a higher price level (c), so in the long run there is no trade-off.',
        topic: PC_TOPIC,
        hl: true,
        keywords: ['long-run Phillips curve', 'LRAS', 'inflationary gap', 'wage increases', 'expectations', 'no trade-off'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', 50), srasCurve('sras1', 'SRAS_1', s1), srasCurve('sras2', 'SRAS_2', s2), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2)],
        points: [
            point(a, { label: 'a', pos: 'right', x: 'Y_f', y: 'PL_1' }),
            point(b, { label: 'b', pos: 'right', x: 'Y_2', y: 'PL_2' }),
            point(c, { label: 'c', pos: 'left', y: 'PL_3' }),
        ],
        arrows: [shiftArrow('ad-rise', ad1, ad2, 72), shiftArrow('sras-fall', s1, s2, 82)],
    });
})();

// ---------------------------------------------------------------------------
// Economic growth
// ---------------------------------------------------------------------------

// Tragakes Fig 11.3a
const growthMonetarist = (() => {
    const e1 = pt(30, 45), e2 = pt(70, 45);
    const ad = (p: Point) => through(p, -2.2);
    return tpl({
        id: 'macro-long-term-growth-monetarist',
        name: 'Long-term growth at full employment',
        description: 'Supply-side growth shifts LRAS (and SRAS) right while AD grows in step, so real GDP rises from Yf1 to Yf2 at full employment with a stable price level.',
        topic: G_TOPIC,
        keywords: ['long-term growth', 'economic growth', 'LRAS shift', 'supply-side policies', 'potential output', 'non-inflationary growth'],
    }, {
        axes: AXES.adas,
        curves: [
            lrasCurve('lras1', 'LRAS_1', e1.x), lrasCurve('lras2', 'LRAS_2', e2.x),
            srasCurve('sras1', 'SRAS_1', srasLine(e1), 20, 70), srasCurve('sras2', 'SRAS_2', srasLine(e2), 20, 70),
            adCurve('ad1', 'AD_1', ad(e1), 75, 15), adCurve('ad2', 'AD_2', ad(e2), 75, 15),
        ],
        points: [point(e1, { x: 'Y_f1', y: 'PL_1' }), point(e2, { x: 'Y_f2', y: 'PL_1' })],
        arrows: [shiftArrow('growth', e1.x, e2.x, 86)],
    });
})();

// Tragakes Fig 11.3b
const growthKeynes = (() => {
    const as1: Kas = kasMove(KAS, -25);
    const as2: Kas = { ...KAS, start: as1.knee };
    const f1 = kasAt(as1, KAS_FE), f2 = kasAt(as2, KAS_FE);
    return tpl({
        id: 'macro-long-term-growth-keynesian',
        name: 'Long-term growth in the Keynesian model',
        description: 'Supply-side growth shifts the Keynesian AS right while AD grows in step, so full employment output rises from Yf1 to Yf2.',
        topic: G_TOPIC,
        keywords: ['long-term growth', 'economic growth', 'Keynesian AS', 'supply-side policies', 'potential output'],
    }, {
        axes: AXES.adas,
        curves: [
            kasCurve('as1', 'AS_1', as1),
            kasCurve('as2', 'AS_2', as2, { strokeDasharray: '6,4' }),
            kadCurve('ad1', 'AD_1', kadLine(f1), f1.y),
            kadCurve('ad2', 'AD_2', kadLine(f2), f2.y),
        ],
        points: [point(f1, { x: 'Y_f1', drop: 'x' }), point(f2, { x: 'Y_f2', drop: 'x' })],
        arrows: [shiftArrow('growth', as1.xmax, as2.xmax, 80)],
    });
})();

export const OBJECTIVES_TEMPLATES: DiagramTemplate[] = [
    fallingLabourDemand, minimumWage, labourRigidities, cyclicalUnemployment, unemploymentTypes,
    demandPull, demandPullKeynes, costPush, deflationAd, deflationSras, deflationarySpiral,
    srpc, srpcAdAs, pcShifts, stagflation, lrpc, lrpcAdAs,
    growthMonetarist, growthKeynes,
];
