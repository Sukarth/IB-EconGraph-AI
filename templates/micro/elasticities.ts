// Price elasticity of demand, income elasticity of demand and price elasticity of supply.
import type { DiagramTemplate } from '../types';
import {
  COL, FILL, P, along, area, arw, clipX, diagram, dot, hShift, horiz, line, lineAB, meet, micro, moved, onX, onY, poly, sample, spline, txt, vTax, vert, xAt,
} from './kit';
import type { Line } from './kit';

// ---------- PED ----------

/** An up arrow beside the price axis and a sideways arrow above the quantity axis, labelled with % changes. */
function pctArrows(p1: number, p2: number, q1: number, q2: number, pLabel: string, qLabel: string) {
  return [
    arw('pct-p', P(4, p1), P(4, p2), { label: pLabel }),
    arw('pct-q', P(q1, 5), P(q2, 5), { label: qLabel }),
  ];
}

// Tragakes Fig 3.1a
const pedInelastic = (() => {
  const D: Line = [P(30, 85), P(62, 10)];
  const A = onY(D, 25);
  const B = onY(D, 40);
  return diagram({
    title: 'Price inelastic demand (0 < PED < 1)',
    summary: 'With price inelastic demand, a 10% rise in price causes a smaller (5%) fall in quantity demanded: the demand curve is steep.',
    curves: [line('demand', 'D', COL.demand, D)],
    annotatedPoints: [dot(A, '', { xl: 'Q_1', yl: 'P_1' }), dot(B, '', { xl: 'Q_2', yl: 'P_2' })],
    arrows: pctArrows(A.y, B.y, A.x, B.x, '10%', '5%'),
  });
})();

// Tragakes Fig 3.1b
const pedElastic = (() => {
  const D: Line = [P(10, 72), P(90, 30)];
  const A = onY(D, 55);
  const B = onY(D, 62);
  return diagram({
    title: 'Price elastic demand (PED > 1)',
    summary: 'With price elastic demand, a 5% rise in price causes a larger (10%) fall in quantity demanded: the demand curve is relatively flat.',
    curves: [line('demand', 'D', COL.demand, D)],
    annotatedPoints: [dot(A, '', { xl: 'Q_1', yl: 'P_1' }), dot(B, '', { xl: 'Q_2', yl: 'P_2' })],
    arrows: pctArrows(A.y, B.y, A.x, B.x, '5%', '10%'),
  });
})();

/** Rectangular hyperbola P x Q = 1200 (unit elastic at every point). */
const hyperbola = (qs: number[]) => sample(q => 1200 / q, qs);

// Tragakes Fig 3.1c
const pedUnit = diagram({
  title: 'Unit elastic demand (PED = 1)',
  summary: 'With unit elastic demand, the percentage change in quantity demanded equals the percentage change in price: the curve is a rectangular hyperbola.',
  curves: [spline('demand', 'D', COL.demand, hyperbola([14, 17, 21, 26, 32, 40, 50, 62, 76, 90]))],
  annotatedPoints: [dot(P(50, 24), '', { xl: 'Q_1', yl: 'P_1' }), dot(P(40, 30), '', { xl: 'Q_2', yl: 'P_2' })],
  arrows: pctArrows(24, 30, 50, 40, '%ΔP', '%ΔQ'),
  textLabels: [txt('note', 66, 70, '% change in Q = % change in P')],
});

// Tragakes Fig 3.1d
const pedZero = diagram({
  title: 'Perfectly inelastic demand (PED = 0)',
  summary: 'Perfectly inelastic demand is vertical: quantity demanded does not change at all when price changes.',
  curves: [vert('demand', 'D', COL.demand, 50, 0, 88)],
  annotatedPoints: [dot(P(50, 0), '', { xl: 'Q_1' })],
});

// Tragakes Fig 3.1e
const pedInfinite = diagram({
  title: 'Perfectly elastic demand (PED = infinity)',
  summary: 'Perfectly elastic demand is horizontal: any rise in price above P_1 makes quantity demanded fall to zero.',
  curves: [horiz('demand', 'D', COL.demand, 50, 0, 88)],
  annotatedPoints: [dot(P(0, 50), '', { yl: 'P_1' })],
});

// Tragakes Fig 3.3
const pedIntersecting = (() => {
  const D1 = lineAB(94, -0.8, 15, 88);
  const D2 = lineAB(160, -2, 38, 74);
  const X = meet(D1, D2);
  const y2 = 30;
  return diagram({
    title: 'Comparing PED on intersecting demand curves',
    summary: 'Where two demand curves cross, the flatter one (D_1) is more elastic than the steeper one (D_2) at every price: the same price fall raises quantity more along D_1.',
    curves: [line('demand-1', 'D_1', COL.demand, D1), line('demand-2', 'D_2', COL.demand, D2)],
    annotatedPoints: [
      dot(X, '', { xl: 'Q_1', yl: 'P_1' }),
      dot(onY(D2, y2), '', { xl: 'Q_2' }),
      dot(onY(D1, y2), '', { xl: 'Q_3', yl: 'P_2' }),
    ],
    textLabels: [txt('note', 72, 88, 'PED of D_1 > PED of D_2\nat each possible price')],
  });
})();

// Tragakes Fig 3.4 (HL)
const pedAlongLine = (() => {
  // P = 50 - Q/2 for Q from 0 to 100, drawn with x = Q, y = 1.6P
  const D: Line = [P(0, 80), P(92, 6.4)];
  const pt = (q: number, name: string) => dot(onX(D, q), name, { xl: String(q), yl: String(50 - q / 2) });
  return diagram({
    title: 'PED varies along a straight-line demand curve',
    summary: 'Along a straight-line demand curve PED falls from infinity to zero: it is elastic above the midpoint (PED = 4 between f and e), unit elastic around the midpoint (d to c) and inelastic below it (PED = 0.25 between b and a).',
    yLabel: 'Price ($)',
    curves: [line('demand', 'D', COL.demand, D)],
    annotatedPoints: [
      pt(10, 'f'), pt(20, 'e'), pt(40, 'd'), pt(50, 'c'), pt(70, 'b'), pt(80, 'a'),
      dot(D[0], '', { yl: '50' }),
    ],
    arrows: [
      { ...along('elastic', D, 0, 42, 12), style: 'brace', label: 'elastic portion\nof demand curve' },
      { ...along('inelastic', D, 56, 86, 12), style: 'brace', label: 'inelastic portion\nof demand curve' },
    ],
    textLabels: [
      txt('ped-4', 21, 74, 'PED = 4'),
      txt('ped-1', 51, 50, 'PED = 1'),
      txt('ped-025', 82, 26, 'PED = 0.25'),
    ],
  });
})();

/** Total revenue areas for a price rise from P_1 to P_2: A is kept, B is lost, C is gained. */
function revenueAreas(q2: number, q1: number, p1: number, p2: number) {
  return [
    area('a', 'A', FILL.neutral, [P(0, 0), P(q2, 0), P(q2, p1), P(0, p1)]),
    area('b', 'B', FILL.loss, [P(q2, 0), P(q1, 0), P(q1, p1), P(q2, p1)]),
    area('c', 'C', FILL.cs, [P(0, p1), P(q2, p1), P(q2, p2), P(0, p2)]),
  ];
}

// Tragakes Fig 3.6a
const tevElastic = (() => {
  // x = 6Q, y = 10P: P rises from 4 to 5, Q falls from 11 to 8
  const D: Line = [P(10, 50 + 0.5556 * 38), P(85, 50 - 0.5556 * 37)];
  return diagram({
    title: 'PED and total revenue: elastic demand',
    summary: 'When demand is elastic, a price rise from $4 to $5 lowers total revenue from $44 to $40: the revenue lost (B) is larger than the revenue gained (C).',
    xLabel: 'Quantity (units)',
    yLabel: 'Price ($)',
    curves: [line('demand', 'D', COL.demand, D)],
    shadedRegions: revenueAreas(48, 66, 40, 50),
    annotatedPoints: [dot(P(48, 50), '', { xl: 'Q_2 = 8', yl: 'P_2 = 5' }), dot(P(66, 40), '', { xl: 'Q_1 = 11', yl: 'P_1 = 4' })],
  });
})();

// Tragakes Fig 3.6b
const tevInelastic = (() => {
  // x = 6Q, y = 8P: P rises from 5 to 7, Q falls from 14 to 12
  const D: Line = [P(60, 72), P(90, 32)];
  return diagram({
    title: 'PED and total revenue: inelastic demand',
    summary: 'When demand is inelastic, a price rise from $5 to $7 raises total revenue from $70 to $84: the revenue gained (C) is larger than the revenue lost (B).',
    xLabel: 'Quantity (units)',
    yLabel: 'Price ($)',
    curves: [line('demand', 'D', COL.demand, D)],
    shadedRegions: revenueAreas(72, 84, 40, 56),
    annotatedPoints: [dot(P(72, 56), '', { xl: 'Q_2 = 12', yl: 'P_2 = 7' }), dot(P(84, 40), '', { xl: 'Q_1 = 14', yl: 'P_1 = 5' })],
  });
})();

// Tragakes Fig 3.6c
const tevUnit = diagram({
  title: 'PED and total revenue: unit elastic demand',
  summary: 'When demand is unit elastic, a price change leaves total revenue unchanged: the revenue gained (C) exactly equals the revenue lost (B).',
  curves: [spline('demand', 'D', COL.demand, hyperbola([14, 17, 21, 26, 30, 40, 50, 62, 76, 90]))],
  shadedRegions: revenueAreas(30, 50, 24, 40),
  annotatedPoints: [dot(P(30, 40), '', { xl: 'Q_2', yl: 'P_2' }), dot(P(50, 24), '', { xl: 'Q_1', yl: 'P_1' })],
});

/** Indirect tax on a market: returns the pieces shared by the tax-and-PED figures. */
function taxRevenue(D: Line, S1: Line, tax: number) {
  const S2 = moved(S1, 0, tax);
  const E1 = meet(D, S1);
  const Et = meet(D, S2);
  const pp = Et.y - tax;
  return { S2, E1, Et, pp };
}

// Tragakes Fig 3.7a
const taxInelastic = (() => {
  const D: Line = [P(26, 90), P(58, 10)];
  const S1 = lineAB(5, 1, 12, 75);
  const { S2, E1, Et, pp } = taxRevenue(D, S1, 25);
  return diagram({
    title: 'Indirect tax revenue with inelastic demand',
    summary: 'With inelastic demand, a tax shifts supply up from S_1 to S_2 but quantity falls only a little, so government tax revenue (shaded) is large.',
    curves: [line('demand', 'D', COL.demand, D), line('supply-1', 'S_1', COL.supply, S1), line('supply-2', 'S_2', COL.supply, clipX(S2, 5, 60))],
    shadedRegions: [area('tax', 'Tax revenue', FILL.tax, [P(0, pp), P(Et.x, pp), Et, P(0, Et.y)], P(12, Et.y - 6))],
    annotatedPoints: [dot(E1, '', { xl: 'Q_1', yl: 'P_1' }), dot(Et, '', { xl: 'Q_t', yl: 'P_t', pos: 'top-left' })],
    arrows: [vTax(S1, S2, 54, 'tax per unit')],
  });
})();

// Tragakes Fig 3.7b
const taxElastic = (() => {
  const D = lineAB(70, -0.5, 5, 92);
  const S1 = lineAB(5, 1, 12, 80);
  const { S2, E1, Et, pp } = taxRevenue(D, S1, 25);
  return diagram({
    title: 'Indirect tax revenue with elastic demand',
    summary: 'With elastic demand, a tax shifts supply up from S_1 to S_2 and quantity falls a lot, so government tax revenue (shaded) is small.',
    curves: [line('demand', 'D', COL.demand, D), line('supply-1', 'S_1', COL.supply, S1), line('supply-2', 'S_2', COL.supply, clipX(S2, 3, 60))],
    shadedRegions: [area('tax', 'Tax revenue', FILL.tax, [P(0, pp), P(Et.x, pp), Et, P(0, Et.y)], P(9, Et.y - 6))],
    annotatedPoints: [dot(E1, '', { xl: 'Q_1', yl: 'P_1' }), dot(Et, '', { xl: 'Q_t', yl: 'P_t', pos: 'top-left' })],
    arrows: [vTax(S1, S2, 54, 'tax per unit')],
  });
})();

/** Supply shifting both ways against a given demand curve (price fluctuations figures). */
function supplySwings(D: Line, title: string, summary: string) {
  const S1 = lineAB(0, 1, 15, 80);
  const S2 = clipX(moved(S1, -20), 2, 65);
  const S3 = clipX(moved(S1, 20), 30, 95);
  const E1 = meet(D, S1);
  const E2 = meet(D, S2);
  const E3 = meet(D, S3);
  return diagram({
    title,
    summary,
    curves: [line('demand', 'D', COL.demand, D), line('supply-2', 'S_2', COL.supply, S2), line('supply-1', 'S_1', COL.supply, S1), line('supply-3', 'S_3', COL.supply, S3)],
    annotatedPoints: [
      dot(E2, '', { xl: 'Q_2', yl: 'P_2' }),
      dot(E1, '', { xl: 'Q_1', yl: 'P_1' }),
      dot(E3, '', { xl: 'Q_3', yl: 'P_3' }),
    ],
    arrows: [hShift('to-s2', S1, S2, 78), hShift('to-s3', S1, S3, 22)],
  });
}

// Tragakes Fig 3.8a
const commoditySupplySwings = supplySwings(
  lineAB(200, -3, 37, 63),
  'Supply shifts with inelastic demand (primary commodities)',
  'With low PED, as for many primary commodities, shifts in supply from S_1 to S_2 or S_3 cause large swings in price (P_2 to P_3) and small changes in quantity.',
);

// Tragakes Fig 3.8b
const manufacturedSupplySwings = supplySwings(
  lineAB(75, -0.5, 5, 95),
  'Supply shifts with elastic demand (manufactured products)',
  'With higher PED, as for most manufactured products, the same shifts in supply cause only small changes in price and larger changes in quantity.',
);

// ---------- YED ----------

// Tragakes Fig 3.9
const yedShifts = (() => {
  const D1: Line = [P(26, 85), P(46, 25)];
  const D2 = moved(D1, -20);
  const D3 = moved(D1, 22);
  const D4 = moved(D1, 46);
  const y = 60;
  const mid = (a: Line, b: Line) => (xAt(a, y) + xAt(b, y)) / 2;
  return diagram({
    title: 'Income elasticity of demand and demand shifts',
    summary: 'When income rises, demand for an inferior good falls (D_1 to D_2), demand for a necessity rises a little (D_1 to D_3) and demand for a luxury rises a lot (D_1 to D_4).',
    curves: [
      line('demand-2', 'D_2', COL.demand, D2),
      line('demand-1', 'D_1', COL.demand, D1),
      line('demand-3', 'D_3', COL.demand, D3),
      line('demand-4', 'D_4', COL.demand, D4),
    ],
    arrows: [hShift('inferior', D1, D2, 76, 3), hShift('necessity', D1, D3, 76, 3), hShift('luxury', D1, D4, 91, 0)],
    textLabels: [
      txt('inferior', mid(D2, D1), y, 'YED < 0\ninferior good'),
      txt('necessity', mid(D1, D3), y, '0 < YED < 1\nincome inelastic,\nnormal good'),
      txt('luxury', mid(D3, D4), y, 'YED > 1\nincome elastic,\nnormal good'),
    ],
  });
})();

// Tragakes Fig 3.10
const engel = (() => {
  // x = 9Q, y = income / 5: A (4, 100), B (7, 150), C (9, 250), D (9, 350), E (8, 450)
  const A = P(36, 20);
  const B = P(63, 30);
  const C = P(81, 50);
  const Dp = P(81, 70);
  const E = P(72, 90);
  const abAtZero = A.y - (A.x * (B.y - A.y)) / (B.x - A.x);
  const bcAtZero = B.x - (B.y * (C.x - B.x)) / (C.y - B.y);
  return diagram({
    title: 'Engel curve',
    summary: 'An Engel curve shows how quantity demanded changes as income rises: YED > 1 (luxury) from A to B, 0 < YED < 1 (necessity) from B to C, YED = 0 from C to D and YED < 0 (inferior) from D to E.',
    xLabel: 'Quantity demanded per week',
    yLabel: 'Income per week ($)',
    curves: [poly('engel', 'Engel curve', COL.demand, [A, B, C, Dp, E])],
    annotatedPoints: [
      dot(A, 'A', { xl: '4', yl: '100', pos: 'bottom-right' }),
      dot(B, 'B', { xl: '7', yl: '150', pos: 'bottom-right' }),
      dot(C, 'C', { xl: '9', yl: '250', pos: 'right' }),
      dot(Dp, 'D', { yl: '350', pos: 'right' }),
      dot(E, 'E', { xl: '8', yl: '450', pos: 'right' }),
    ],
    // Dashed extensions of the A-B and B-C segments, showing where each would cut the axes.
    arrows: [
      arw('ab-extended', P(0, abAtZero), A, { heads: 'none', strokeDasharray: '4,4', width: 1, color: COL.neutral }),
      arw('bc-extended', P(bcAtZero, 0), B, { heads: 'none', strokeDasharray: '4,4', width: 1, color: COL.neutral }),
    ],
    textLabels: [
      txt('luxury', 30, 34, 'YED > 1\nluxury'),
      txt('necessity', 52, 46, '0 < YED < 1\nnecessity'),
      txt('zero', 62, 60, 'YED = 0'),
      txt('inferior', 46, 82, 'YED < 0\ninferior good'),
    ],
  });
})();

// ---------- PES ----------

// Tragakes Fig 3.13a
const pesInelastic = (() => {
  const S: Line = [P(15, 0), P(55, 85)];
  const A = onY(S, 30);
  const B = onY(S, 45);
  return diagram({
    title: 'Price inelastic supply (PES < 1)',
    summary: 'With price inelastic supply, a 10% rise in price causes a smaller (5%) rise in quantity supplied: the supply curve meets the quantity axis.',
    curves: [line('supply', 'S', COL.supply, S)],
    annotatedPoints: [dot(A, '', { xl: 'Q_1', yl: 'P_1' }), dot(B, '', { xl: 'Q_2', yl: 'P_2' })],
    arrows: pctArrows(A.y, B.y, A.x, B.x, '10%', '5%'),
  });
})();

// Tragakes Fig 3.13b
const pesElastic = (() => {
  const S: Line = [P(0, 12), P(85, 60)];
  const A = onY(S, 35);
  const B = onY(S, 45);
  return diagram({
    title: 'Price elastic supply (PES > 1)',
    summary: 'With price elastic supply, a 10% rise in price causes a larger (15%) rise in quantity supplied: the supply curve meets the price axis.',
    curves: [line('supply', 'S', COL.supply, S)],
    annotatedPoints: [dot(A, '', { xl: 'Q_1', yl: 'P_1' }), dot(B, '', { xl: 'Q_2', yl: 'P_2' })],
    arrows: pctArrows(A.y, B.y, A.x, B.x, '10%', '15%'),
  });
})();

// Tragakes Fig 3.13c
const pesUnit = diagram({
  title: 'Unit elastic supply (PES = 1)',
  summary: 'Any straight-line supply curve through the origin is unit elastic, whatever its slope.',
  curves: [
    line('supply-1', 'S_1', COL.supply, [P(0, 0), P(40, 85)]),
    line('supply-2', 'S_2', COL.supply, [P(0, 0), P(62, 72)]),
    line('supply-3', 'S_3', COL.supply, [P(0, 0), P(80, 48)]),
  ],
  textLabels: [txt('note', 70, 90, 'PES = 1 along every line through the origin')],
});

// Tragakes Fig 3.13d
const pesZero = diagram({
  title: 'Perfectly inelastic supply (PES = 0)',
  summary: 'Perfectly inelastic supply is vertical: quantity supplied does not respond to price at all.',
  curves: [vert('supply', 'S', COL.supply, 50, 0, 88)],
  annotatedPoints: [dot(P(50, 0), '', { xl: 'Q_1' })],
});

// Tragakes Fig 3.13e
const pesInfinite = diagram({
  title: 'Perfectly elastic supply (PES = infinity)',
  summary: 'Perfectly elastic supply is horizontal: firms will supply any quantity at P_1 and nothing below it.',
  curves: [horiz('supply', 'S', COL.supply, 50, 0, 88)],
  annotatedPoints: [dot(P(0, 50), '', { yl: 'P_1' })],
});

// Tragakes Fig 3.14
const pesTime = (() => {
  const E = P(45, 45);
  const S2: Line = [P(45 - 45 / 1.6, 0), P(73, 45 + 1.6 * 28)];
  const S3 = lineAB(27, 0.4, 0, 90);
  const y2 = 60;
  return diagram({
    title: 'Time and PES',
    summary: 'Supply becomes more elastic the more time firms have to respond: after a 10% price rise quantity is fixed immediately (S_1), rises a little in the short run (S_2) and much more in the long run (S_3).',
    curves: [
      vert('supply-1', 'S_1', COL.supply, E.x, 0, 88),
      line('supply-2', 'S_2', COL.supply, S2),
      line('supply-3', 'S_3', COL.supply, S3),
    ],
    annotatedPoints: [
      dot(E, '', { xl: 'Q_1', yl: 'P_1' }),
      dot(onY(S2, y2), '', { xl: 'Q_2', yl: 'P_2' }),
      dot(onY(S3, y2), '', { xl: 'Q_3' }),
    ],
    arrows: [
      arw('pct-p', P(4, E.y), P(4, y2), { label: '10%' }),
      arw('pct-q-short', P(E.x, 5), P(onY(S2, y2).x, 5), { label: '3%' }),
      arw('pct-q-long', P(E.x, 12), P(onY(S3, y2).x, 12), { label: '15%' }),
    ],
    textLabels: [txt('immediate', 33, 92, 'immediate'), txt('short', 86, 92, 'short run'), txt('long', 90, 70, 'long run')],
  });
})();

/** Demand shifting both ways against a given supply curve (price fluctuations figures). */
function demandSwings(S: Line, title: string, summary: string) {
  const D1 = lineAB(130, -1.6, 28, 75);
  const D2 = moved(D1, 15);
  const D3 = moved(D1, -15);
  const E1 = meet(D1, S);
  const E2 = meet(D2, S);
  const E3 = meet(D3, S);
  return diagram({
    title,
    summary,
    curves: [line('supply', 'S', COL.supply, S), line('demand-3', 'D_3', COL.demand, D3), line('demand-1', 'D_1', COL.demand, D1), line('demand-2', 'D_2', COL.demand, D2)],
    annotatedPoints: [
      dot(E2, '', { xl: 'Q_2', yl: 'P_2' }),
      dot(E1, '', { xl: 'Q_1', yl: 'P_1' }),
      dot(E3, '', { xl: 'Q_3', yl: 'P_3' }),
    ],
    arrows: [hShift('to-d2', D1, D2, 80), hShift('to-d3', D1, D3, 16)],
  });
}

// Tragakes Fig 3.15a
const commodityDemandSwings = demandSwings(
  lineAB(-20, 1.4, 22, 78),
  'Demand shifts with inelastic supply (primary commodities)',
  'With low PES, as for many primary commodities, shifts in demand from D_1 to D_2 or D_3 cause large swings in price and small changes in quantity.',
);

// Tragakes Fig 3.15b
const manufacturedDemandSwings = demandSwings(
  lineAB(30, 0.4, 8, 95),
  'Demand shifts with elastic supply (manufactured products)',
  'With higher PES, as for most manufactured products, the same shifts in demand cause only small changes in price and larger changes in quantity.',
);

export const ELASTICITY_TEMPLATES: DiagramTemplate[] = [
  micro({ id: 'micro-ped-inelastic', name: 'Price inelastic demand', description: 'A steep demand curve where a price change causes a proportionately smaller change in quantity demanded.', topic: 'Elasticity of demand', keywords: ['PED', 'inelastic', 'price elasticity of demand', 'steep demand'], data: pedInelastic }),
  micro({ id: 'micro-ped-elastic', name: 'Price elastic demand', description: 'A flat demand curve where a price change causes a proportionately larger change in quantity demanded.', topic: 'Elasticity of demand', keywords: ['PED', 'elastic', 'price elasticity of demand', 'flat demand'], data: pedElastic }),
  micro({ id: 'micro-ped-unit-elastic', name: 'Unit elastic demand', description: 'A rectangular hyperbola demand curve where PED equals 1 at every price.', topic: 'Elasticity of demand', keywords: ['PED', 'unit elastic', 'rectangular hyperbola', 'PED = 1'], data: pedUnit }),
  micro({ id: 'micro-ped-perfectly-inelastic', name: 'Perfectly inelastic demand', description: 'A vertical demand curve: PED = 0.', topic: 'Elasticity of demand', keywords: ['PED', 'perfectly inelastic', 'vertical demand', 'PED = 0'], data: pedZero }),
  micro({ id: 'micro-ped-perfectly-elastic', name: 'Perfectly elastic demand', description: 'A horizontal demand curve: PED is infinite.', topic: 'Elasticity of demand', keywords: ['PED', 'perfectly elastic', 'horizontal demand', 'infinite'], data: pedInfinite }),
  micro({ id: 'micro-ped-intersecting-demand', name: 'Comparing PED of two demand curves', description: 'Two demand curves crossing at one price: the flatter one is more elastic at every price.', topic: 'Elasticity of demand', keywords: ['PED', 'compare', 'slope', 'intersecting demand curves'], data: pedIntersecting }),
  micro({ id: 'micro-ped-along-linear-demand', name: 'PED along a straight-line demand curve', description: 'PED falling along a straight-line demand curve: elastic above the midpoint, unit elastic at it, inelastic below.', topic: 'Elasticity of demand', hl: true, keywords: ['PED', 'midpoint', 'variable elasticity', 'linear demand', 'calculation'], data: pedAlongLine }),
  micro({ id: 'micro-ped-revenue-elastic', name: 'PED and total revenue: elastic', description: 'A price rise on elastic demand reduces total revenue: revenue lost exceeds revenue gained.', topic: 'Elasticity of demand', keywords: ['PED', 'total revenue', 'elastic', 'pricing decisions'], data: tevElastic }),
  micro({ id: 'micro-ped-revenue-inelastic', name: 'PED and total revenue: inelastic', description: 'A price rise on inelastic demand increases total revenue: revenue gained exceeds revenue lost.', topic: 'Elasticity of demand', keywords: ['PED', 'total revenue', 'inelastic', 'pricing decisions'], data: tevInelastic }),
  micro({ id: 'micro-ped-revenue-unit', name: 'PED and total revenue: unit elastic', description: 'A price change on unit elastic demand leaves total revenue unchanged.', topic: 'Elasticity of demand', keywords: ['PED', 'total revenue', 'unit elastic'], data: tevUnit }),
  micro({ id: 'micro-ped-tax-revenue-inelastic', name: 'Tax revenue with inelastic demand', description: 'An indirect tax on a good with inelastic demand: quantity falls little and tax revenue is large.', topic: 'Elasticity of demand', keywords: ['PED', 'indirect tax', 'tax revenue', 'inelastic'], data: taxInelastic }),
  micro({ id: 'micro-ped-tax-revenue-elastic', name: 'Tax revenue with elastic demand', description: 'An indirect tax on a good with elastic demand: quantity falls a lot and tax revenue is small.', topic: 'Elasticity of demand', keywords: ['PED', 'indirect tax', 'tax revenue', 'elastic'], data: taxElastic }),
  micro({ id: 'micro-ped-commodity-price-swings', name: 'Price swings with inelastic demand', description: 'Supply shifts against inelastic demand cause large price fluctuations, as in primary commodity markets.', topic: 'Elasticity of demand', keywords: ['PED', 'primary commodities', 'price volatility', 'agriculture', 'supply shifts'], data: commoditySupplySwings }),
  micro({ id: 'micro-ped-manufactured-price-swings', name: 'Price swings with elastic demand', description: 'Supply shifts against elastic demand cause only small price changes, as in manufactured goods markets.', topic: 'Elasticity of demand', keywords: ['PED', 'manufactured goods', 'price stability', 'supply shifts'], data: manufacturedSupplySwings }),
  micro({ id: 'micro-yed-demand-shifts', name: 'YED and demand shifts', description: 'How demand shifts when income rises for an inferior good, a necessity and a luxury.', topic: 'Elasticity of demand', keywords: ['YED', 'income elasticity', 'inferior good', 'normal good', 'luxury', 'necessity'], data: yedShifts }),
  micro({ id: 'micro-yed-engel-curve', name: 'Engel curve', description: 'An Engel curve relating income to quantity demanded, with sections for luxury, necessity and inferior good.', topic: 'Elasticity of demand', keywords: ['YED', 'Engel curve', 'income', 'inferior good', 'luxury', 'necessity'], data: engel }),
  micro({ id: 'micro-pes-inelastic', name: 'Price inelastic supply', description: 'A steep supply curve where a price change causes a proportionately smaller change in quantity supplied.', topic: 'Elasticity of supply', keywords: ['PES', 'inelastic supply', 'price elasticity of supply'], data: pesInelastic }),
  micro({ id: 'micro-pes-elastic', name: 'Price elastic supply', description: 'A flat supply curve where a price change causes a proportionately larger change in quantity supplied.', topic: 'Elasticity of supply', keywords: ['PES', 'elastic supply', 'price elasticity of supply'], data: pesElastic }),
  micro({ id: 'micro-pes-unit-elastic', name: 'Unit elastic supply', description: 'Straight-line supply curves through the origin, all with PES = 1.', topic: 'Elasticity of supply', keywords: ['PES', 'unit elastic', 'origin', 'PES = 1'], data: pesUnit }),
  micro({ id: 'micro-pes-perfectly-inelastic', name: 'Perfectly inelastic supply', description: 'A vertical supply curve: PES = 0.', topic: 'Elasticity of supply', keywords: ['PES', 'perfectly inelastic', 'vertical supply', 'PES = 0'], data: pesZero }),
  micro({ id: 'micro-pes-perfectly-elastic', name: 'Perfectly elastic supply', description: 'A horizontal supply curve: PES is infinite.', topic: 'Elasticity of supply', keywords: ['PES', 'perfectly elastic', 'horizontal supply'], data: pesInfinite }),
  micro({ id: 'micro-pes-time', name: 'PES and time', description: 'Supply becoming more elastic from the immediate period to the short run and the long run.', topic: 'Elasticity of supply', keywords: ['PES', 'time', 'short run', 'long run', 'momentary'], data: pesTime }),
  micro({ id: 'micro-pes-commodity-price-swings', name: 'Price swings with inelastic supply', description: 'Demand shifts against inelastic supply cause large price fluctuations, as in primary commodity markets.', topic: 'Elasticity of supply', keywords: ['PES', 'primary commodities', 'price volatility', 'demand shifts'], data: commodityDemandSwings }),
  micro({ id: 'micro-pes-manufactured-price-swings', name: 'Price swings with elastic supply', description: 'Demand shifts against elastic supply cause only small price changes, as in manufactured goods markets.', topic: 'Elasticity of supply', keywords: ['PES', 'manufactured goods', 'price stability', 'demand shifts'], data: manufacturedDemandSwings }),
];
