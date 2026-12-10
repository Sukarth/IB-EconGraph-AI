// Government intervention: price ceilings and floors, indirect taxes and subsidies.
import type { DiagramTemplate } from '../types';
import {
  COL, FILL, P, area, arw, brace, clipX, diagram, dot, horiz, line, lineAB, meet, micro, moved, onX, onY, txt, vTax, vert, yAt,
} from './kit';
import type { Line } from './kit';

const D0 = lineAB(95, -1, 15, 85);
const S0 = lineAB(5, 1, 12, 85);
const E0 = meet(D0, S0);

// ---------- Price ceilings ----------

// Tragakes Fig 4.1
const priceCeiling = (() => {
  const pc = 32;
  const Qs = onY(S0, pc);
  const Qd = onY(D0, pc);
  return diagram({
    title: 'Price ceiling (maximum price)',
    summary: 'A price ceiling P_c set below the equilibrium price cuts quantity supplied to Q_s and raises quantity demanded to Q_d, creating a shortage (excess demand).',
    curves: [line('demand', 'D', COL.demand, D0), line('supply', 'S', COL.supply, S0), horiz('ceiling', 'price ceiling', COL.policy, pc, 0, 88, { strokeDasharray: '6,4' })],
    annotatedPoints: [
      dot(E0, '', { xl: 'Q_e', yl: 'P_e' }),
      dot(Qs, '', { xl: 'Q_s', yl: 'P_c' }),
      dot(Qd, '', { xl: 'Q_d' }),
    ],
    arrows: [brace('shortage', P(Qs.x + 1, pc - 1.5), P(Qd.x - 1, pc - 1.5), 'shortage =\nexcess demand', 'right')],
  });
})();

/**
 * Areas a to e after a price ceiling at pc on straight D and S: consumer surplus
 * is a + c, producer surplus e, and b + d is the welfare loss.
 */
function ceilingWelfare(D: Line, S: Line, pc: number) {
  const E = meet(D, S);
  const Qs = onY(S, pc);
  const top = onX(D, Qs.x);
  const mid = P(Qs.x, E.y);
  const lossCentre = P((top.x + E.x + Qs.x) / 3, (top.y + E.y + Qs.y) / 3);
  return {
    E, Qs, top, Qd: onY(D, pc),
    regions: [
      area('a', 'a', FILL.cs, [P(0, yAt(D, 0)), top, mid, P(0, E.y)]),
      area('c', 'c', FILL.cs, [P(0, E.y), mid, Qs, P(0, pc)]),
      area('e', 'e', FILL.ps, [P(0, yAt(S, 0)), Qs, P(0, pc)]),
      area('b', 'b', FILL.loss, [top, E, mid]),
      area('d', 'd', FILL.loss, [mid, E, Qs]),
    ],
    loss: arw('welfare-loss', P(E.x + 8, top.y + 12), P(lossCentre.x + 1, lossCentre.y + 2), { label: 'welfare loss' }),
  };
}

// Tragakes Fig 4.2b
const ceilingWelfareT = (() => {
  const D = lineAB(84, -0.8, 0, 90);
  const S = lineAB(15, 0.7, 0, 85);
  const pc = 34;
  const w = ceilingWelfare(D, S, pc);
  return diagram({
    title: 'Price ceiling: welfare effects',
    summary: 'With a price ceiling, consumers who still buy gain area c from producers but lose b, producers lose c and d, and b + d is the welfare (deadweight) loss from underproduction.',
    curves: [line('demand', 'D = MB', COL.demand, D), line('supply', 'S = MC', COL.supply, S), horiz('ceiling', 'price ceiling', COL.policy, pc, 0, 92, { strokeDasharray: '6,4' })],
    shadedRegions: w.regions,
    annotatedPoints: [
      dot(w.E, '', { xl: 'Q_e', yl: 'P_e', pos: 'right' }),
      dot(w.Qs, '', { xl: 'Q_s', yl: 'P_c' }),
      dot(w.Qd, '', { xl: 'Q_d' }),
    ],
    arrows: [w.loss],
  });
})();

// Tragakes Fig 4.4 (HL calculation)
const ceilingCalc = (() => {
  // D: P = 14 - 0.3Q, S: P = 2 + 0.3Q, ceiling P = 5; drawn with x = 2Q, y = 6P
  const D: Line = [P(0, 84), P(80, 12)];
  const S: Line = [P(0, 12), P(76, 12 + 0.9 * 76)];
  const w = ceilingWelfare(D, S, 30);
  return diagram({
    title: 'Price ceiling: calculating the effects',
    summary: 'With D: P = 14 - 0.3Q and S: P = 2 + 0.3Q, a ceiling of 5 gives Q_s = 10 and Q_d = 30, a shortage of 20; welfare loss = 1/2 x (11 - 5) x (20 - 10) = 30.',
    yLabel: 'Price (P)',
    xLabel: 'Quantity (thousands)',
    curves: [line('demand', 'D = MB', COL.demand, D), line('supply', 'S = MC', COL.supply, S)],
    shadedRegions: w.regions,
    annotatedPoints: [
      dot(w.E, '', { xl: '20', yl: 'P_e = 8', pos: 'right' }),
      dot(w.Qs, '', { xl: 'Q_s = 10', yl: 'P_c = 5' }),
      dot(w.Qd, '', { xl: 'Q_d = 30' }),
      dot(w.top, '', { yl: '11' }),
      dot(D[0], '', { yl: '14' }),
      dot(S[0], '', { yl: '2' }),
    ],
    arrows: [w.loss, brace('shortage', P(w.Qs.x + 1, 28.5), P(w.Qd.x - 1, 28.5), 'shortage =\nexcess demand', 'right')],
  });
})();

// extra figure on p174: price ceiling exercise with numbers
const ceilingNumbers = (() => {
  // D: P = 70 - 5Q, S: P = 10 + 5Q; ceiling 30; drawn with x = 6Q, y = P
  const D: Line = [P(0, 70), P(78, 5)];
  const S: Line = [P(0, 10), P(72, 70)];
  const pc = 30;
  return diagram({
    title: 'Price ceiling: a worked example',
    summary: 'Equilibrium is Q = 6 thousand at P = 40 euros; a ceiling of 30 euros cuts quantity supplied to 4 thousand while quantity demanded rises to 8 thousand, a shortage of 4 thousand units.',
    yLabel: 'Price (euros)',
    xLabel: 'Quantity (thousands)',
    curves: [line('demand', 'D', COL.demand, D), line('supply', 'S', COL.supply, S), horiz('ceiling', 'price ceiling', COL.policy, pc, 0, 88, { strokeDasharray: '6,4' })],
    annotatedPoints: [
      dot(meet(D, S), '', { xl: '6', yl: '40' }),
      dot(onY(S, pc), '', { xl: '4', yl: '30' }),
      dot(onY(D, pc), '', { xl: '8' }),
      dot(D[0], '', { yl: '70' }),
      dot(S[0], '', { yl: '10' }),
    ],
    arrows: [brace('shortage', P(onY(S, pc).x + 1, pc - 1.5), P(onY(D, pc).x - 1, pc - 1.5), 'shortage', 'right')],
  });
})();

// ---------- Price floors ----------

// Tragakes Fig 4.5
const priceFloor = (() => {
  const pf = 68;
  const Qd = onY(D0, pf);
  const Qs = onY(S0, pf);
  return diagram({
    title: 'Price floor (minimum price)',
    summary: 'A price floor P_f set above the equilibrium price raises quantity supplied to Q_s and cuts quantity demanded to Q_d, creating a surplus (excess supply).',
    curves: [line('demand', 'D', COL.demand, D0), line('supply', 'S', COL.supply, S0), horiz('floor', 'price floor', COL.policy, pf, 0, 88, { strokeDasharray: '6,4' })],
    annotatedPoints: [
      dot(E0, '', { xl: 'Q_e', yl: 'P_e' }),
      dot(Qd, '', { xl: 'Q_d', yl: 'P_f' }),
      dot(Qs, '', { xl: 'Q_s' }),
    ],
    arrows: [brace('surplus', P(Qd.x + 1, pf + 1.5), P(Qs.x - 1, pf + 1.5), 'excess supply =\nsurplus')],
  });
})();

/** Price floor with government buying the surplus: the extra demand curve and the welfare pieces. */
function floorPurchase(D: Line, S: Line, pf: number) {
  const E = meet(D, S);
  const Qd = onY(D, pf);
  const Qs = onY(S, pf);
  const Dg = moved(D, Qs.x - Qd.x);
  return { E, Qd, Qs, Dg };
}

// Tragakes Fig 4.6
const floorPurchaseT = (() => {
  const pf = 66;
  const { E, Qd, Qs, Dg } = floorPurchase(D0, S0, pf);
  return diagram({
    title: 'Price floor with government purchases',
    summary: 'To keep an agricultural price at the floor P_f, the government buys the surplus Q_s - Q_d, which adds to demand: D plus government purchases passes through the point where supply meets the floor.',
    curves: [
      line('demand', 'D', COL.demand, D0),
      line('demand-gov', 'D + government\npurchases', COL.demand, clipX(Dg, Qs.x - 3, Qs.x + 16), { strokeDasharray: '6,4' }),
      line('supply', 'S', COL.supply, S0),
    ],
    annotatedPoints: [
      dot(E, '', { xl: 'Q_e', yl: 'P_e' }),
      dot(Qd, '', { xl: 'Q_d', yl: 'P_f' }),
      dot(Qs, '', { xl: 'Q_s' }),
    ],
    arrows: [brace('surplus', P(Qd.x + 1, pf + 1.5), P(Qs.x - 2, pf + 1.5), 'excess supply =\nsurplus')],
  });
})();

/** Welfare loss of a floor with government purchases: the spending rectangle minus the triangle above supply. */
function floorLoss(E: ReturnType<typeof P>, Qd: ReturnType<typeof P>, Qs: ReturnType<typeof P>) {
  return [
    area('spending', '', FILL.spend, [P(Qd.x, 0), P(Qs.x, 0), Qs, Qd]),
    area('loss', 'Welfare loss', FILL.loss, [P(Qd.x, 0), P(Qs.x, 0), Qs, E, Qd]),
  ];
}

// Tragakes Fig 4.7b
const floorWelfare = (() => {
  const D = lineAB(88, -0.8, 0, 90);
  const S = lineAB(12, 0.8, 0, 88);
  const pf = 62;
  const { E, Qd, Qs, Dg } = floorPurchase(D, S, pf);
  return diagram({
    title: 'Price floor: welfare effects with government purchases',
    summary: 'Consumers lose surplus, producers gain, and the government spends P_f x (Q_s - Q_d) buying the surplus; the welfare loss is the spending rectangle minus the triangle above supply.',
    curves: [
      line('demand', 'D = MB', COL.demand, D),
      line('demand-gov', 'D + government\npurchases', COL.demand, clipX(Dg, Qs.x - 3, Qs.x + 16), { strokeDasharray: '6,4' }),
      line('supply', 'S = MC', COL.supply, S),
    ],
    shadedRegions: floorLoss(E, Qd, Qs),
    annotatedPoints: [
      dot(E, '', { xl: 'Q_e', yl: 'P_e', pos: 'right' }),
      dot(Qd, '', { xl: 'Q_d', yl: 'P_f' }),
      dot(Qs, '', { xl: 'Q_s' }),
    ],
    arrows: [brace('surplus', P(Qd.x + 1, pf + 1.5), P(Qs.x - 2, pf + 1.5), 'excess supply =\nsurplus')],
  });
})();

// Tragakes Fig 4.8 (HL calculation)
const floorCalc = (() => {
  // D: P = 35 - 0.25Q, S: P = 5 + 0.25Q, floor 25; drawn with x = 0.8Q, y = 2.2P
  const D: Line = [P(0, 77), P(88, 77 - 0.6875 * 88)];
  const S: Line = [P(0, 11), P(80, 11 + 0.6875 * 80)];
  const { E, Qd, Qs, Dg } = floorPurchase(D, S, 55);
  return diagram({
    title: 'Price floor: calculating the effects',
    summary: 'With D: P = 35 - 0.25Q and S: P = 5 + 0.25Q, a floor of 25 gives Q_d = 40 and Q_s = 80; the government buys the surplus of 40 at a cost of 25 x 40 = 1000.',
    yLabel: 'Price (P)',
    xLabel: 'Quantity (thousand kg)',
    curves: [
      line('demand', 'D = MB', COL.demand, D),
      line('demand-gov', 'D + government\npurchases', COL.demand, clipX(Dg, Qs.x - 3, Qs.x + 14), { strokeDasharray: '6,4' }),
      line('supply', 'S = MC', COL.supply, S),
    ],
    shadedRegions: floorLoss(E, Qd, Qs),
    annotatedPoints: [
      dot(E, '', { xl: '60', yl: '20', pos: 'right' }),
      dot(Qd, '', { xl: 'Q_d = 40', yl: 'P_f = 25' }),
      dot(Qs, '', { xl: 'Q_s = 80' }),
      dot(D[0], '', { yl: '35' }),
      dot(S[0], '', { yl: '5' }),
    ],
    arrows: [brace('surplus', P(Qd.x + 1, Qd.y + 1.5), P(Qs.x - 2, Qd.y + 1.5), 'surplus =\nexcess supply')],
  });
})();

// extra figure on p182: price floor exercise with numbers
const floorNumbers = (() => {
  const D: Line = [P(0, 70), P(78, 5)];
  const S: Line = [P(0, 10), P(72, 70)];
  const pf = 50;
  return diagram({
    title: 'Price floor: a worked example',
    summary: 'Equilibrium is Q = 6 thousand at P = 40 euros; a floor of 50 euros cuts quantity demanded to 4 thousand while quantity supplied rises to 8 thousand, a surplus of 4 thousand units.',
    yLabel: 'Price (euros)',
    xLabel: 'Quantity (thousands)',
    curves: [line('demand', 'D', COL.demand, D), line('supply', 'S', COL.supply, S), horiz('floor', 'price floor', COL.policy, pf, 0, 88, { strokeDasharray: '6,4' })],
    annotatedPoints: [
      dot(meet(D, S), '', { xl: '6', yl: '40' }),
      dot(onY(D, pf), '', { xl: '4', yl: '50' }),
      dot(onY(S, pf), '', { xl: '8' }),
      dot(D[0], '', { yl: '70' }),
      dot(S[0], '', { yl: '10' }),
    ],
    arrows: [brace('surplus', P(onY(D, pf).x + 1, pf + 1.5), P(onY(S, pf).x - 1, pf + 1.5), 'surplus')],
  });
})();

// Tragakes Fig 4.9
const minimumWage = (() => {
  const D = lineAB(90, -0.8, 15, 90);
  const S = lineAB(-5, 1.2, 20, 78);
  const wm = 66;
  const E = meet(D, S);
  const Qd = onY(D, wm);
  const Qs = onY(S, wm);
  return diagram({
    title: 'Minimum wage',
    summary: 'A minimum wage W_m above the equilibrium wage raises the quantity of labour supplied to Q_s and cuts the quantity demanded by firms to Q_d: the labour surplus is unemployment.',
    xLabel: 'Quantity of labour',
    yLabel: 'Wage (W)',
    curves: [
      line('demand', 'D_L', COL.demand, D),
      line('supply', 'S_L', COL.supply, S),
      horiz('min-wage', 'minimum wage', COL.policy, wm, 0, 88, { strokeDasharray: '6,4' }),
    ],
    annotatedPoints: [
      dot(E, '', { xl: 'Q_e', yl: 'W_e' }),
      dot(Qd, '', { xl: 'Q_d', yl: 'W_m' }),
      dot(Qs, '', { xl: 'Q_s' }),
    ],
    arrows: [brace('unemployment', P(Qd.x + 1, wm + 1.5), P(Qs.x - 1, wm + 1.5), 'excess supply of labour\n= unemployment')],
  });
})();

// Tragakes Fig 4.10a
const fixingShortage = (() => {
  const D1 = lineAB(98, -0.8, 30, 95);
  const qx = 55;
  const pe = yAt(D1, qx);
  const pfx = pe - 14;
  return diagram({
    title: 'Price fixed below equilibrium: shortage',
    summary: 'With a fixed number of tickets (vertical supply), a price fixed at P_fx below the equilibrium P_e leaves quantity demanded (b) above the tickets available (a): a shortage.',
    yLabel: 'Price of tickets',
    curves: [vert('supply', 'S', COL.supply, qx, 0, 88), line('demand', 'D_1', COL.demand, D1)],
    annotatedPoints: [
      dot(P(qx, pe), '', { yl: 'P_e' }),
      dot(P(qx, pfx), 'a', { pos: 'bottom-right' }),
      dot(onY(D1, pfx), 'b', { yl: 'P_fx', pos: 'bottom-left' }),
    ],
  });
})();

// Tragakes Fig 4.10b
const fixingSurplus = (() => {
  const D2 = lineAB(80, -0.8, 25, 85);
  const qx = 55;
  const pe = yAt(D2, qx);
  const pfx = pe + 12;
  return diagram({
    title: 'Price fixed above equilibrium: surplus',
    summary: 'With a fixed number of tickets (vertical supply), a price fixed at P_fx above the equilibrium P_e leaves quantity demanded (c) below the tickets available (d): unsold tickets.',
    yLabel: 'Price of tickets',
    curves: [vert('supply', 'S', COL.supply, qx, 0, 88), line('demand', 'D_2', COL.demand, D2)],
    annotatedPoints: [
      dot(P(qx, pe), '', { yl: 'P_e' }),
      dot(P(qx, pfx), 'd', { yl: 'P_fx', pos: 'top-right' }),
      dot(onY(D2, pfx), 'c', { pos: 'top' }),
    ],
  });
})();

// ---------- Indirect taxes ----------

// Tragakes Fig 4.11a
const taxShift = (() => {
  const S1 = lineAB(8, 0.65, 0, 85);
  const S2 = moved(S1, 0, 22);
  return diagram({
    title: 'Indirect (specific) tax shifts supply up',
    summary: 'A specific tax per unit shifts the supply curve vertically upward by the amount of the tax, from S_1 to S_2 = S_1 + tax, parallel to the original.',
    curves: [line('supply-1', 'S_1', COL.supply, S1), line('supply-2', 'S_2 = S_1 + tax', COL.supply, S2)],
    arrows: [arw('shift', P(50, yAt(S1, 50) + 3), P(50, yAt(S2, 50) - 3)), vTax(S1, S2, 54, 'tax', 'wedge', true)],
  });
})();

/**
 * Label spot in the upper-left part of a tax or subsidy rectangle from (0, bottom) to
 * `corner`, clear of the supply curve that crosses it diagonally.
 */
const upperLeft = (corner: ReturnType<typeof P>, bottom: number) => P(corner.x * 0.3, corner.y - (corner.y - bottom) * 0.3);

/** Indirect tax geometry: S_2 = S_1 + tax, consumer and producer prices and quantities. */
function taxCase(D: Line, S1: Line, tax: number) {
  const S2 = moved(S1, 0, tax);
  const E = meet(D, S1);
  const Et = meet(D, S2);
  const pp = Et.y - tax;
  return { S2, E, Et, pp, Pp: P(Et.x, pp) };
}

const TD = lineAB(90, -0.85, 0, 92);
const TS = lineAB(10, 0.75, 0, 92);

// Tragakes Fig 4.11b
const taxMarket = (() => {
  const { S2, E, Et, pp, Pp } = taxCase(TD, TS, 24);
  return diagram({
    title: 'Indirect tax: market outcomes',
    summary: 'A specific tax shifts supply from S_1 to S_2: the price consumers pay rises to P_c, the price producers keep falls to P_p, quantity falls to Q_t and the government collects the shaded tax revenue.',
    curves: [line('demand', 'D', COL.demand, TD), line('supply-1', 'S_1', COL.supply, TS), line('supply-2', 'S_2 = S_1 + tax', COL.supply, clipX(S2, 0, 82))],
    shadedRegions: [area('revenue', 'Tax revenue', FILL.tax, [P(0, pp), Pp, Et, P(0, Et.y)], upperLeft(Et, pp))],
    annotatedPoints: [
      dot(E, '', { xl: 'Q*', yl: 'P*', pos: 'right' }),
      dot(Et, '', { xl: 'Q_t', yl: 'P_c', pos: 'top-right' }),
      dot(Pp, '', { yl: 'P_p' }),
    ],
    arrows: [vTax(TS, S2, 76, 'tax per unit')],
  });
})();

/** CS, PS, tax revenue and welfare loss under an indirect tax. */
function taxWelfareRegions(D: Line, S1: Line, c: ReturnType<typeof taxCase>) {
  return [
    area('cs', 'CS', FILL.cs, [P(0, yAt(D, 0)), c.Et, P(0, c.Et.y)]),
    area('ps', 'PS', FILL.ps, [P(0, yAt(S1, 0)), c.Pp, P(0, c.pp)]),
    area('revenue', 'Tax revenue', FILL.tax, [P(0, c.pp), c.Pp, c.Et, P(0, c.Et.y)], upperLeft(c.Et, c.pp)),
    area('loss-a', 'a', FILL.loss, [c.Et, c.E, P(c.Et.x, c.E.y)]),
    area('loss-b', 'b', FILL.loss, [P(c.Et.x, c.E.y), c.E, c.Pp]),
  ];
}

/** Centre of welfare-loss triangle b (below P*), where the welfare loss pointer aims. */
const lossB = (c: ReturnType<typeof taxCase>) => P((2 * c.Et.x + c.E.x) / 3, (2 * c.E.y + c.pp) / 3);

// Tragakes Fig 4.12b
const taxWelfare = (() => {
  const c = taxCase(TD, TS, 24);
  return diagram({
    title: 'Indirect tax: welfare effects',
    summary: 'After the tax, consumer and producer surplus shrink, part of what they lose becomes government tax revenue, and the rest (areas a + b) is welfare loss.',
    curves: [line('demand', 'D = MB', COL.demand, TD), line('supply-1', 'S_1 = MC', COL.supply, TS), line('supply-2', 'S_2 = S_1 + tax', COL.supply, clipX(c.S2, 0, 82))],
    shadedRegions: taxWelfareRegions(TD, TS, c),
    annotatedPoints: [
      dot(c.E, '', { xl: 'Q*', yl: 'P*', pos: 'right' }),
      dot(c.Et, '', { xl: 'Q_t', yl: 'P_c', pos: 'top-right' }),
      dot(c.Pp, '', { yl: 'P_p' }),
    ],
    arrows: [vTax(TS, c.S2, 80, 'tax per unit'), arw('to-loss', P(c.E.x + 11.5, lossB(c).y), P(lossB(c).x + 1.5, lossB(c).y))],
    textLabels: [txt('welfare-loss', c.E.x + 20.5, lossB(c).y, 'welfare loss = a + b')],
  });
})();

// Tragakes Figs 4.13 and 4.14b (HL calculation)
const taxCalc = (() => {
  // D: P = 30 - 0.5Q, S_1: P = 2 + 0.5Q, tax 6; drawn with x = 1.5Q, y = 2.8P
  const D: Line = [P(0, 84), P(84, 5.6)];
  const S1: Line = [P(0, 5.6), P(70, 5.6 + (0.5 * 2.8 / 1.5) * 70)];
  const c = taxCase(D, S1, 6 * 2.8);
  return diagram({
    title: 'Indirect tax: calculating the effects',
    summary: 'With D: P = 30 - 0.5Q and S_1: P = 2 + 0.5Q, a tax of 6 per unit cuts quantity from 28 to 22; consumers pay 19, producers keep 13, tax revenue is 6 x 22 = 132 and welfare loss is 1/2 x 6 x 6 = 18.',
    yLabel: 'Price (euros)',
    xLabel: 'Quantity per day',
    curves: [line('demand', 'D = MB', COL.demand, D), line('supply-1', 'S_1 = MC', COL.supply, S1), line('supply-2', 'S_2 = S_1 + tax', COL.supply, clipX(c.S2, 0, 56))],
    shadedRegions: taxWelfareRegions(D, S1, c),
    annotatedPoints: [
      dot(c.E, '', { xl: '28', yl: 'P* = 16', pos: 'right' }),
      dot(c.Et, '', { xl: '22', yl: 'P_c = 19', pos: 'top-right' }),
      dot(c.Pp, '', { yl: 'P_p = 13' }),
      dot(D[0], '', { yl: '30' }),
      dot(S1[0], '', { yl: '2' }),
    ],
    arrows: [vTax(S1, c.S2, 50, 'tax = 6')],
  });
})();

// ---------- Subsidies ----------

/** Subsidy geometry: S_2 = S_1 - subsidy, consumer and producer prices and quantities. */
function subsidyCase(D: Line, S1: Line, s: number) {
  const S2 = moved(S1, 0, -s);
  const E = meet(D, S1);
  const Esb = meet(D, S2);
  const Pp = P(Esb.x, Esb.y + s);
  return { S2, E, Esb, Pp };
}

const SD = lineAB(95, -1.1, 15, 80);
const SS = lineAB(28, 0.75, 0, 82);

// Tragakes Fig 4.15
const subsidyMarket = (() => {
  const c = subsidyCase(SD, SS, 24);
  return diagram({
    title: 'Subsidy: market outcomes',
    summary: 'A per-unit subsidy shifts supply down from S_1 to S_2: consumers pay a lower price P_c, producers receive P_p (P_c plus the subsidy), quantity rises to Q_sb and the government pays the shaded amount.',
    curves: [line('demand', 'D', COL.demand, SD), line('supply-1', 'S_1', COL.supply, SS), line('supply-2', 'S_2 = S_1 - subsidy', COL.supply, clipX(c.S2, 5, 72))],
    shadedRegions: [area('spending', 'Government spending', FILL.spend, [P(0, c.Esb.y), c.Esb, c.Pp, P(0, c.Pp.y)], upperLeft(c.Pp, c.Esb.y))],
    annotatedPoints: [
      dot(c.E, '', { xl: 'Q*', yl: 'P*', pos: 'top-left' }),
      dot(c.Esb, '', { xl: 'Q_sb', yl: 'P_c', pos: 'right' }),
      dot(c.Pp, '', { yl: 'P_p' }),
    ],
    arrows: [vTax(SS, c.S2, 54, 'subsidy'),arw('shift', P(18, yAt(SS, 18) - 3), P(18, yAt(c.S2, 18) + 3))],
  });
})();

// Tragakes Fig 4.16b
const subsidyWelfare = (() => {
  const D = lineAB(92, -0.95, 0, 85);
  const S1 = lineAB(28, 0.75, 0, 82);
  const c = subsidyCase(D, S1, 20);
  return diagram({
    title: 'Subsidy: welfare effects',
    summary: 'A subsidy raises both consumer and producer surplus, but the government pays more than their combined gain; the shaded triangle a is the welfare loss from overproduction.',
    curves: [line('demand', 'D = MB', COL.demand, D), line('supply-1', 'S_1 = MC', COL.supply, S1), line('supply-2', 'S_2 = S_1 - subsidy', COL.supply, clipX(c.S2, 0, 72))],
    shadedRegions: [
      area('ps-gain', 'gain in PS', FILL.ps, [P(0, c.E.y), c.E, c.Pp, P(0, c.Pp.y)]),
      area('cs-gain', 'gain in CS', FILL.cs, [P(0, c.Esb.y), c.Esb, c.E, P(0, c.E.y)]),
      area('loss', 'a', FILL.loss, [c.E, c.Pp, c.Esb]),
    ],
    annotatedPoints: [
      dot(c.E, '', { xl: 'Q*', yl: 'P*', pos: 'top-left' }),
      dot(c.Esb, '', { xl: 'Q_sb', yl: 'P_c', pos: 'right' }),
      dot(c.Pp, '', { yl: 'P_p' }),
    ],
    arrows: [
      // Short label: a longer one runs into the S_2 label and the welfare loss pointer.
      vTax(S1, c.S2, 57, 'subsidy'),
      arw('to-loss', P(c.Esb.x + 21, c.Esb.y - 4), P((c.E.x + 2 * c.Esb.x) / 3 + 1, (c.E.y + c.Pp.y + c.Esb.y) / 3 - 0.5)),
    ],
    textLabels: [txt('welfare-loss', c.Esb.x + 28, c.Esb.y - 6, 'welfare loss')],
  });
})();

// Tragakes Fig 4.18 (HL calculation)
const subsidyCalc = (() => {
  // D: P = 30 - 0.5Q, S_1: P = 10 + 0.5Q, subsidy 4; drawn with x = 1.5Q, y = 2.8P
  const D: Line = [P(0, 84), P(84, 5.6)];
  const S1: Line = [P(0, 28), P(60, 28 + (1.4 / 1.5) * 60)];
  const c = subsidyCase(D, S1, 4 * 2.8);
  return diagram({
    title: 'Subsidy: calculating the effects',
    summary: 'With D: P = 30 - 0.5Q and S_1: P = 10 + 0.5Q, a subsidy of 4 per unit raises quantity from 20 to 24; consumers pay 18, producers receive 22 and government spending is 4 x 24 = 96.',
    yLabel: 'Price ($)',
    xLabel: 'Quantity per day',
    curves: [line('demand', 'D = MB', COL.demand, D), line('supply-1', 'S_1 = MC', COL.supply, S1), line('supply-2', 'S_2 = S_1 - subsidy', COL.supply, clipX(c.S2, 0, 72))],
    shadedRegions: [area('spending', 'Government spending', FILL.spend, [P(0, c.Esb.y), c.Esb, c.Pp, P(0, c.Pp.y)], upperLeft(c.Pp, c.Esb.y))],
    annotatedPoints: [
      dot(c.E, '', { xl: '20', yl: 'P* = 20', pos: 'top-left' }),
      dot(c.Esb, '', { xl: '24', yl: 'P_c = 18', pos: 'right' }),
      dot(c.Pp, '', { yl: 'P_p = 22' }),
      dot(D[0], '', { yl: '30' }),
      dot(S1[0], '', { yl: '10' }),
      dot(c.S2[0], '', { yl: '6' }),
    ],
    arrows: [vTax(S1, c.S2, 60, 'subsidy per unit = $4', 'wedge', true)],
  });
})();

export const GOVERNMENT_TEMPLATES: DiagramTemplate[] = [
  micro({ id: 'micro-price-ceiling', name: 'Price ceiling (maximum price)', description: 'A maximum price below equilibrium causing a shortage.', topic: 'Government intervention', keywords: ['price ceiling', 'maximum price', 'Pmax', 'shortage', 'excess demand', 'rent control', 'price control'], data: priceCeiling }),
  micro({ id: 'micro-price-ceiling-welfare', name: 'Price ceiling: welfare', description: 'Consumer surplus, producer surplus and welfare loss under a maximum price.', topic: 'Government intervention', keywords: ['price ceiling', 'welfare loss', 'deadweight loss', 'consumer surplus', 'producer surplus'], data: ceilingWelfareT }),
  micro({ id: 'micro-price-ceiling-calculation', name: 'Price ceiling: calculation', description: 'A maximum price with values on the axes for calculating the shortage, surplus changes and welfare loss.', topic: 'Government intervention', hl: true, keywords: ['price ceiling', 'calculation', 'shortage', 'welfare loss'], data: ceilingCalc }),
  micro({ id: 'micro-price-ceiling-numeric', name: 'Price ceiling (with numbers)', description: 'A maximum price on a market with numbered axes, for reading off the shortage.', topic: 'Government intervention', hl: true, keywords: ['price ceiling', 'calculation', 'shortage', 'linear equations'], data: ceilingNumbers }),
  micro({ id: 'micro-price-floor', name: 'Price floor (minimum price)', description: 'A minimum price above equilibrium causing a surplus.', topic: 'Government intervention', keywords: ['price floor', 'minimum price', 'Pmin', 'surplus', 'excess supply', 'price support'], data: priceFloor }),
  micro({ id: 'micro-price-floor-government-purchase', name: 'Price floor with government purchases', description: 'An agricultural price floor kept in place by the government buying the surplus.', topic: 'Government intervention', keywords: ['price floor', 'agriculture', 'government purchases', 'surplus', 'buffer stock'], data: floorPurchaseT }),
  micro({ id: 'micro-price-floor-welfare', name: 'Price floor: welfare', description: 'Government spending and welfare loss when a price floor is maintained by buying the surplus.', topic: 'Government intervention', keywords: ['price floor', 'welfare loss', 'government spending', 'agriculture'], data: floorWelfare }),
  micro({ id: 'micro-price-floor-calculation', name: 'Price floor: calculation', description: 'A price floor with government purchases and values on the axes for calculating spending and welfare effects.', topic: 'Government intervention', hl: true, keywords: ['price floor', 'calculation', 'government spending', 'surplus'], data: floorCalc }),
  micro({ id: 'micro-price-floor-numeric', name: 'Price floor (with numbers)', description: 'A minimum price on a market with numbered axes, for reading off the surplus.', topic: 'Government intervention', hl: true, keywords: ['price floor', 'calculation', 'surplus', 'linear equations'], data: floorNumbers }),
  micro({ id: 'micro-minimum-wage', name: 'Minimum wage', description: 'A minimum wage above the equilibrium wage creating a labour surplus (unemployment).', topic: 'Government intervention', keywords: ['minimum wage', 'labour market', 'unemployment', 'price floor', 'labour surplus', 'excess supply of labour'], data: minimumWage }),
  micro({ id: 'micro-price-fixing-shortage', name: 'Price fixed below equilibrium (tickets)', description: 'A fixed supply of tickets priced below equilibrium, creating a shortage.', topic: 'Government intervention', keywords: ['price fixing', 'tickets', 'shortage', 'vertical supply'], data: fixingShortage }),
  micro({ id: 'micro-price-fixing-surplus', name: 'Price fixed above equilibrium (tickets)', description: 'A fixed supply of tickets priced above equilibrium, leaving unsold tickets.', topic: 'Government intervention', keywords: ['price fixing', 'tickets', 'surplus', 'vertical supply'], data: fixingSurplus }),
  micro({ id: 'micro-indirect-tax-shift', name: 'Indirect tax: supply shift', description: 'A specific per-unit tax shifting the supply curve up by the amount of the tax.', topic: 'Government intervention', keywords: ['indirect tax', 'specific tax', 'excise', 'supply shift'], data: taxShift }),
  micro({ id: 'micro-indirect-tax', name: 'Indirect tax: market outcomes', description: 'A specific tax raising the consumer price, lowering the producer price and quantity, with tax revenue shaded.', topic: 'Government intervention', keywords: ['indirect tax', 'specific tax', 'tax incidence', 'tax revenue', 'excise'], data: taxMarket }),
  micro({ id: 'micro-indirect-tax-welfare', name: 'Indirect tax: welfare', description: 'Consumer and producer surplus, tax revenue and welfare loss after an indirect tax.', topic: 'Government intervention', keywords: ['indirect tax', 'welfare loss', 'deadweight loss', 'tax incidence', 'consumer surplus'], data: taxWelfare }),
  micro({ id: 'micro-indirect-tax-calculation', name: 'Indirect tax: calculation', description: 'An indirect tax with values on the axes for calculating incidence, tax revenue and welfare loss.', topic: 'Government intervention', hl: true, keywords: ['indirect tax', 'calculation', 'tax incidence', 'tax revenue', 'welfare loss'], data: taxCalc }),
  micro({ id: 'micro-subsidy', name: 'Subsidy: market outcomes', description: 'A per-unit subsidy lowering the consumer price and raising quantity, with government spending shaded.', topic: 'Government intervention', keywords: ['subsidy', 'producer subsidy', 'government spending', 'supply shift', 'lower price', 'incidence'], data: subsidyMarket }),
  micro({ id: 'micro-subsidy-welfare', name: 'Subsidy: welfare', description: 'Gains in consumer and producer surplus and the welfare loss from overproduction under a subsidy.', topic: 'Government intervention', keywords: ['subsidy', 'welfare loss', 'overproduction', 'consumer surplus', 'producer surplus'], data: subsidyWelfare }),
  micro({ id: 'micro-subsidy-calculation', name: 'Subsidy: calculation', description: 'A subsidy with values on the axes for calculating prices, quantity and government spending.', topic: 'Government intervention', hl: true, keywords: ['subsidy', 'calculation', 'government spending'], data: subsidyCalc }),
];
