// Demand-side and supply-side policies: the money market, expansionary and
// contractionary policy, crowding out and the multiplier (Tragakes ch 13).
import type { DiagramTemplate } from '../types';
import type { Point } from '../../types';
import {
    AXES, COLOR, KAS, KAS_FE, KAS_HIGH, adCurve, adLine, brace, kadCurve, kadLine, kasAt, kasCurve, lineCurve,
    lrasCurve, meet, point, pt, shifted, shiftArrow, srasCurve, srasLine, through, tpl, vertical, type Kas,
} from './helpers';

const MON_TOPIC = 'Monetary policy';
const DEM_TOPIC = 'Demand-side policies';
const FIS_TOPIC = 'Fiscal policy';

const FE = kasAt(KAS, KAS_FE);
const HIGH = kasAt(KAS, KAS_HIGH);

// Tragakes Fig 13.1a
const moneyMarket = (() => {
    const e = pt(55, 45);
    const dm = adLine(e);
    return tpl({
        id: 'macro-money-market',
        name: 'The money market',
        description: 'The equilibrium rate of interest is where the demand for money meets the money supply, which the central bank fixes (a vertical Sm).',
        topic: MON_TOPIC,
        hl: true,
        keywords: ['money market', 'interest rate', 'equilibrium interest rate', 'demand for money', 'money supply', 'Ms', 'Md', 'central bank', 'monetary policy'],
    }, {
        axes: AXES.money,
        curves: [vertical('sm', 'S_m', COLOR.sras, e.x, 0, 90), adCurve('dm', 'D_m', dm, 82, 12)],
        points: [point(e, { x: 'Q_e', y: 'i_e' })],
    });
})();

// Tragakes Fig 13.1b
const moneySupplyChanges = (() => {
    const e1 = pt(50, 45);
    const dm = adLine(e1, -1.2);
    const xs = [50, 65, 35];
    return tpl({
        id: 'macro-money-supply-changes',
        name: 'Changes in the money supply',
        description: 'An increase in the money supply (Sm1 to Sm2) lowers the rate of interest to i2; a decrease (Sm1 to Sm3) raises it to i3.',
        topic: MON_TOPIC,
        hl: true,
        keywords: ['money supply', 'interest rate', 'expansionary monetary policy', 'contractionary monetary policy', 'central bank', 'open market operations'],
    }, {
        axes: AXES.money,
        curves: [...xs.map((x, i) => vertical(`sm${i + 1}`, `S_m${i + 1}`, COLOR.sras, x, 0, 90)), adCurve('dm', 'D_m', dm, 85, 12)],
        points: xs.map((x, i) => point(meet(dm, x), { x: `Q_${i + 1}`, y: `i_${i + 1}` })),
        arrows: [shiftArrow('increase', 50, 65, 84), shiftArrow('decrease', 50, 35, 84)],
    });
})();

// Tragakes Fig 13.2a
const expansionary = (() => {
    const e2 = pt(55, 55);
    const ad2 = adLine(e2), sras = srasLine(e2), ad1 = shifted(ad2, -15);
    return tpl({
        id: 'macro-expansionary-policy',
        name: 'Expansionary policy closes a recessionary gap',
        description: 'Expansionary fiscal or monetary policy increases AD from AD1 to AD2, raising real GDP from Y1 to full employment Yf and the price level from PL1 to PL2.',
        topic: DEM_TOPIC,
        keywords: ['expansionary fiscal policy', 'expansionary monetary policy', 'recessionary gap', 'increase in AD', 'government spending', 'interest rate cut', 'tax cut'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', e2.x), srasCurve('sras', 'SRAS', sras), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2)],
        points: [point(meet(ad1, sras), { x: 'Y_1', y: 'PL_1' }), point(e2, { x: 'Y_f', y: 'PL_2' })],
        arrows: [shiftArrow('increase', ad1, ad2, 80)],
    });
})();

// Tragakes Fig 13.2b
const expansionaryKeynes = (() => {
    const e1 = pt(40, KAS.y0);
    const ad1 = kadLine(e1), ad2 = kadLine(FE);
    return tpl({
        id: 'macro-expansionary-policy-keynesian',
        name: 'Expansionary policy in the Keynesian model',
        description: 'With spare capacity, expansionary policy shifts AD right and raises real GDP from Y1 to Yf with only a small rise in the price level.',
        topic: DEM_TOPIC,
        keywords: ['expansionary fiscal policy', 'expansionary monetary policy', 'Keynesian', 'Keynesian AS', 'recessionary gap', 'increase in AD'],
    }, {
        axes: AXES.adas,
        curves: [kasCurve('as', 'Keynesian AS'), kadCurve('ad1', 'AD_1', ad1, e1.y), kadCurve('ad2', 'AD_2', ad2, FE.y)],
        points: [point(e1, { x: 'Y_1', y: 'PL_1' }), point(FE, { x: 'Y_f', y: 'PL_2' })],
        arrows: [shiftArrow('increase', ad1, ad2, 55)],
    });
})();

// Tragakes Fig 13.3a
const contractionary = (() => {
    const e2 = pt(50, 45);
    const ad2 = adLine(e2), sras = srasLine(e2), ad1 = shifted(ad2, 15);
    return tpl({
        id: 'macro-contractionary-policy',
        name: 'Contractionary policy closes an inflationary gap',
        description: 'Contractionary fiscal or monetary policy reduces AD from AD1 to AD2, lowering real GDP from Y1 to full employment Yf and the price level from PL1 to PL2.',
        topic: DEM_TOPIC,
        keywords: ['contractionary fiscal policy', 'contractionary monetary policy', 'inflationary gap', 'decrease in AD', 'interest rate rise', 'tax increase', 'inflation'],
    }, {
        axes: AXES.adas,
        curves: [lrasCurve('lras', 'LRAS', e2.x), srasCurve('sras', 'SRAS', sras), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2)],
        points: [point(meet(ad1, sras), { x: 'Y_1', y: 'PL_1' }), point(e2, { x: 'Y_f', y: 'PL_2' })],
        arrows: [shiftArrow('decrease', ad1, ad2, 76)],
    });
})();

// Tragakes Fig 13.3b
const contractionaryKeynes = (() => {
    const ad1 = kadLine(HIGH), ad2 = kadLine(FE);
    return tpl({
        id: 'macro-contractionary-policy-keynesian',
        name: 'Contractionary policy in the Keynesian model',
        description: 'Contractionary policy shifts AD left from AD1 to AD2, bringing real GDP back from Y1 to full employment Yf and lowering the price level.',
        topic: DEM_TOPIC,
        keywords: ['contractionary fiscal policy', 'contractionary monetary policy', 'Keynesian', 'Keynesian AS', 'inflationary gap', 'decrease in AD'],
    }, {
        axes: AXES.adas,
        curves: [kasCurve('as', 'Keynesian AS'), kadCurve('ad1', 'AD_1', ad1, HIGH.y), kadCurve('ad2', 'AD_2', ad2, FE.y)],
        points: [point(HIGH, { x: 'Y_1', y: 'PL_1' }), point(FE, { x: 'Y_f', y: 'PL_2' })],
        arrows: [shiftArrow('decrease', ad1, ad2, 62)],
    });
})();

// Tragakes Fig 13.4a
const partialCrowdingOut = (() => {
    const e1 = pt(40, 35);
    const ad1 = adLine(e1), sras = srasLine(e1);
    const ad2 = shifted(ad1, 30), ad3 = shifted(ad1, 15);
    return tpl({
        id: 'macro-crowding-out-partial',
        name: 'Partial crowding out',
        description: 'Higher government spending shifts AD to AD2, but government borrowing raises interest rates and private investment falls, so AD only reaches AD3.',
        topic: FIS_TOPIC,
        hl: true,
        keywords: ['crowding out', 'government borrowing', 'interest rates', 'private investment', 'expansionary fiscal policy', 'budget deficit'],
    }, {
        axes: AXES.adas,
        curves: [
            srasCurve('sras', 'SRAS', sras),
            adCurve('ad1', 'AD_1', ad1),
            adCurve('ad2', 'AD_2', ad2),
            adCurve('ad3', 'AD_3', ad3, 66, 14),
        ],
        points: [
            point(e1, { x: 'Y_1', y: 'PL_1' }),
            point(meet(ad3, sras), { x: 'Y_3', y: 'PL_3' }),
            point(meet(ad2, sras), { x: 'Y_2', y: 'PL_2' }),
        ],
        arrows: [
            shiftArrow('due-to-g', ad1, ad2, 76, 1.8, { label: 'increase in G' }),
            shiftArrow('due-to-i', ad2, ad3, 40, 1.8, { label: 'fall in I' }),
        ],
    });
})();

// Tragakes Fig 13.4b
const completeCrowdingOut = (() => {
    const e1 = pt(40, 40);
    const ad1 = adLine(e1), sras = srasLine(e1), ad2 = shifted(ad1, 20);
    return tpl({
        id: 'macro-crowding-out-complete',
        name: 'Complete crowding out',
        description: 'If the fall in private investment equals the rise in government spending, AD shifts back from AD2 to AD1 and real GDP returns to Y1.',
        topic: FIS_TOPIC,
        hl: true,
        keywords: ['crowding out', 'complete crowding out', 'government borrowing', 'interest rates', 'private investment', 'fiscal policy'],
    }, {
        axes: AXES.adas,
        curves: [srasCurve('sras', 'SRAS', sras), adCurve('ad1', 'AD_1', ad1), adCurve('ad2', 'AD_2', ad2)],
        points: [point(e1, { x: 'Y_1', y: 'PL_1' }), point(meet(ad2, sras), { x: 'Y_2', y: 'PL_2' })],
        arrows: [
            shiftArrow('due-to-g', ad1, ad2, 74, 1.8, { label: 'increase in G' }),
            shiftArrow('due-to-i', ad2, ad1, 32, 1.8, { label: 'fall in I' }),
        ],
    });
})();

// Tragakes Fig 13.6
const multiplier = (() => {
    const eqs = [pt(22, 40), pt(34, 40), pt(70, 40)];
    const ads = eqs.map(p => through(p, -2));
    return tpl({
        id: 'macro-multiplier',
        name: 'The multiplier',
        description: 'An injection of autonomous spending ($8m) shifts AD from AD1 to AD2; induced consumption ($24m) shifts it on to AD3, so real GDP rises by $32m, a multiplier of 4.',
        topic: FIS_TOPIC,
        hl: true,
        keywords: ['multiplier', 'Keynesian multiplier', 'autonomous spending', 'induced spending', 'marginal propensity to consume', 'MPC', 'MPS', 'MPW', 'injections', 'multiplier effect'],
    }, {
        axes: AXES.adas,
        curves: ads.map((l, i) => lineCurve(`ad${i + 1}`, `AD_${i + 1}`, COLOR.ad, l, 75, 12)),
        points: eqs.map((p, i) => point(p, { x: `Y_${i + 1}`, ...(i === 0 ? { y: 'PL' } : {}) })),
        arrows: [
            brace('autonomous', pt(eqs[0].x, 79), pt(eqs[1].x - 0.4, 79), 'autonomous $8m'),
            brace('induced', pt(eqs[1].x + 0.4, 79), pt(eqs[2].x, 79), 'induced $24m'),
            brace('total', pt(eqs[0].x, 89), pt(eqs[2].x, 89), 'total increase in real GDP $32m'),
        ],
    });
})();

// Tragakes Fig 13.7
const multiplierPriceLevel = (() => {
    const k: Kas = { y0: 25, knee: 55, xmax: 65, yv: 40, top: 92 };
    const eqs: Point[] = [pt(35, 25), pt(k.knee, k.y0), pt(k.xmax, k.yv), pt(k.xmax, 70)];
    const ads = eqs.map(p => adLine(p));
    return tpl({
        id: 'macro-multiplier-price-level',
        name: 'The multiplier and the price level',
        description: 'Equal increases in AD raise real GDP by the full multiplier effect on the horizontal Keynesian AS, by less where the AS slopes upward, and not at all on the vertical section, where only prices rise.',
        topic: FIS_TOPIC,
        hl: true,
        keywords: ['multiplier', 'Keynesian AS', 'price level', 'increase in AD', 'spare capacity', 'full employment', 'inflation'],
    }, {
        axes: AXES.adas,
        curves: [
            kasCurve('as', 'Keynesian AS', k),
            ...ads.map((l, i) => lineCurve(`ad${i + 1}`, `AD_${i + 1}`, COLOR.ad, l, Math.min(eqs[i].y + 38, 95), Math.max(eqs[i].y - 22, 6))),
        ],
        points: [
            point(eqs[0], { x: 'Y_1', y: 'PL_1' }),
            point(eqs[1], { x: 'Y_2' }),
            point(eqs[2], { x: 'Y_3', y: 'PL_2' }),
            point(eqs[3], { y: 'PL_3', dotted: true }),
        ],
        arrows: [
            shiftArrow('rise-1', ads[0], ads[1], 37),
            shiftArrow('rise-2', ads[1], ads[2], 52),
            shiftArrow('rise-3', ads[2], ads[3], 76),
        ],
    });
})();

export const POLICY_TEMPLATES: DiagramTemplate[] = [
    expansionary, expansionaryKeynes, contractionary, contractionaryKeynes,
    moneyMarket, moneySupplyChanges,
    partialCrowdingOut, completeCrowdingOut, multiplier, multiplierPriceLevel,
];
