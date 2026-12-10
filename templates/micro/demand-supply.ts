// Demand, supply and competitive market equilibrium.
import type { DiagramTemplate } from '../types';
import {
  COL, FILL, P, along, area, arw, brace, clipX, clipY, diagram, dot, hShift, line, lineAB, meet, micro, moved, onX, onY, sample, spline, txt, vert, xAt,
} from './kit';
import type { Line } from './kit';

// ---------- Demand ----------

// Tragakes Fig 2.1
const indDemand = (() => {
  const D = lineAB(100, -1, 15, 85);
  const A = onX(D, 40);
  return diagram({
    title: 'Demand curve',
    summary: 'An individual consumer\'s demand curve: as price falls, quantity demanded rises (the law of demand).',
    curves: [line('demand', 'D', COL.demand, D)],
    annotatedPoints: [dot(A, '', { xl: 'Q_1', yl: 'P_1' })],
  });
})();

// Tragakes Fig 2.2 (the three panels drawn on one set of axes)
const marketDemand = (() => {
  // q_A = 10 - P, q_B = 5 - P/2, market Q = 15 - 1.5P; drawn with x = 5Q, y = 8P
  const DA = lineAB(80, -1.6, 5, 45);
  const DB = lineAB(80, -3.2, 2.5, 22.5);
  const DM = lineAB(80, -1.6 / 1.5, 7.5, 67.5);
  const y = 32;
  return diagram({
    title: 'Market demand as the sum of individual demands',
    summary: 'Market demand is the horizontal sum of individual demand curves: at each price, the quantities demanded by all consumers are added together.',
    curves: [
      line('demand-a', 'D_A', COL.demand, DA, { strokeDasharray: '6,4', width: 1.5 }),
      line('demand-b', 'D_B', '#f97316', DB, { strokeDasharray: '6,4', width: 1.5 }),
      line('demand-m', 'D_M', COL.demand, DM),
    ],
    annotatedPoints: [
      dot(onY(DB, y), '', { xl: 'q_B' }),
      dot(onY(DA, y), '', { xl: 'q_A' }),
      dot(onY(DM, y), '', { xl: 'q_A + q_B', yl: 'P_1' }),
    ],
    textLabels: [txt('note', 62, 60, 'D_M = D_A + D_B (added horizontally)')],
  });
})();

// Tragakes Fig 2.3 (and Fig 2.4b)
const demandShifts = (() => {
  const D1: Line = [P(34, 82), P(70, 26)];
  const D2 = moved(D1, 24);
  const D3 = moved(D1, -24);
  const y = 62;
  return diagram({
    title: 'Shifts in the demand curve',
    summary: 'A change in a non-price determinant of demand shifts the whole curve: right from D_1 to D_2 is an increase in demand, left to D_3 is a decrease.',
    curves: [
      line('demand-3', 'D_3', COL.demand, D3),
      line('demand-1', 'D_1', COL.demand, D1),
      line('demand-2', 'D_2', COL.demand, D2),
    ],
    annotatedPoints: [
      dot(onY(D3, y), '', { xl: 'Q_3' }),
      dot(onY(D1, y), '', { xl: 'Q_1', yl: 'P_1' }),
      dot(onY(D2, y), '', { xl: 'Q_2' }),
    ],
    arrows: [hShift('increase', D1, D2, 74, 3), hShift('decrease', D1, D3, 74, 3)],
    textLabels: [
      txt('increase', xAt(D1, 74) + 12, 82, 'increase\nin demand'),
      txt('decrease', xAt(D1, 74) - 12, 82, 'decrease\nin demand'),
    ],
  });
})();

// Tragakes Fig 2.4a
const movementAlongDemand = (() => {
  const D = lineAB(100, -1, 15, 85);
  const A = onX(D, 35);
  const B = onX(D, 58);
  return diagram({
    title: 'Movement along the demand curve',
    summary: 'A change in the good\'s own price causes a movement along the demand curve (a change in quantity demanded), here from A to B as price falls from P_1 to P_2.',
    curves: [line('demand', 'D', COL.demand, D)],
    annotatedPoints: [
      dot(A, 'A', { xl: 'Q_1', yl: 'P_1' }),
      dot(B, 'B', { xl: 'Q_2', yl: 'P_2' }),
    ],
    arrows: [{ ...along('move', D, 39, 54, 4), label: 'change in\nquantity demanded', labelSide: 'left' }],
  });
})();

// ---------- Supply ----------

// Tragakes Fig 2.5
const firmSupply = (() => {
  const S = lineAB(0, 1, 15, 85);
  return diagram({
    title: 'Supply curve',
    summary: 'A firm\'s supply curve slopes upward: the higher the price, the greater the quantity supplied (the law of supply).',
    curves: [line('supply', 'S', COL.supply, S)],
    annotatedPoints: [dot(onX(S, 50), '', { xl: 'Q_1', yl: 'P_1' })],
  });
})();

// Tragakes Fig 2.6 (the three panels drawn on one set of axes)
const marketSupply = (() => {
  // q_A = 2(P - 1), q_B = P - 1, market Q = 3(P - 1); drawn with x = 4Q, y = 10P
  const SA = clipY([P(0, 10), P(80, 110)], 15, 80);
  const SB = clipY([P(0, 10), P(40, 110)], 15, 80);
  const SM = clipY([P(0, 10), P(120, 110)], 15, 80);
  const y = 40;
  return diagram({
    title: 'Market supply as the sum of individual supplies',
    summary: 'Market supply is the horizontal sum of the supply curves of all firms: at each price, the quantities supplied by every firm are added together.',
    curves: [
      line('supply-b', 'S_B', '#0ea5e9', SB, { strokeDasharray: '6,4', width: 1.5 }),
      line('supply-a', 'S_A', COL.supply, SA, { strokeDasharray: '6,4', width: 1.5 }),
      line('supply-m', 'S_M', COL.supply, SM),
    ],
    annotatedPoints: [
      dot(onY(SB, y), '', { xl: 'q_B' }),
      dot(onY(SA, y), '', { xl: 'q_A' }),
      dot(onY(SM, y), '', { xl: 'q_A + q_B', yl: 'P_1' }),
    ],
    textLabels: [txt('note', 70, 30, 'S_M = S_A + S_B (added horizontally)')],
  });
})();

// Tragakes Fig 2.7
const verticalSupply = diagram({
  title: 'Vertical supply curve',
  summary: 'When quantity is fixed (theatre seats for one show, Stradivarius violins), supply is vertical: quantity supplied cannot respond to price.',
  curves: [vert('supply', 'S', COL.supply, 50, 0, 88)],
  annotatedPoints: [dot(P(50, 0), '', { xl: 'Q_1' })],
  textLabels: [txt('note', 72, 60, 'quantity supplied\nis fixed')],
});

// Tragakes Fig 2.8a
const movementAlongSupply = (() => {
  const S = lineAB(0, 1, 15, 82);
  const A = onX(S, 40);
  const B = onX(S, 60);
  return diagram({
    title: 'Movement along the supply curve',
    summary: 'A change in the good\'s own price causes a movement along the supply curve (a change in quantity supplied), here from A to B as price rises from P_1 to P_2.',
    curves: [line('supply', 'S', COL.supply, S)],
    annotatedPoints: [
      dot(A, 'A', { xl: 'Q_1', yl: 'P_1', pos: 'top-left' }),
      dot(B, 'B', { xl: 'Q_2', yl: 'P_2', pos: 'top-left' }),
    ],
    arrows: [{ ...along('move', S, 44, 56, -4), label: 'change in\nquantity supplied', labelSide: 'right' }],
  });
})();

// Tragakes Fig 2.8b
const supplyShifts = (() => {
  const S1: Line = [P(30, 18), P(66, 78)];
  const S2 = moved(S1, 24);
  const S3 = moved(S1, -24);
  const y = 45;
  return diagram({
    title: 'Shifts in the supply curve',
    summary: 'A change in a non-price determinant of supply shifts the whole curve: right from S_1 to S_2 is an increase in supply, left to S_3 is a decrease.',
    curves: [
      line('supply-3', 'S_3', COL.supply, S3),
      line('supply-1', 'S_1', COL.supply, S1),
      line('supply-2', 'S_2', COL.supply, S2),
    ],
    annotatedPoints: [
      dot(onY(S3, y), '', { xl: 'Q_3' }),
      dot(onY(S1, y), '', { xl: 'Q_1', yl: 'P_1' }),
      dot(onY(S2, y), '', { xl: 'Q_2' }),
    ],
    arrows: [hShift('increase', S1, S2, 72, 3), hShift('decrease', S1, S3, 72, 3)],
    textLabels: [
      txt('increase', xAt(S1, 63) + 12, 63, 'increase\nin supply'),
      txt('decrease', xAt(S1, 63) - 12, 63, 'decrease\nin supply'),
    ],
  });
})();

// Tragakes Fig 2.10, top panel
const marginalProduct = (() => {
  const f = (x: number) => 70 - 0.025 * (x - 40) ** 2;
  return diagram({
    title: 'Marginal product and diminishing marginal returns',
    summary: 'As more units of a variable input (labour) are added to a fixed input, marginal product first rises and then falls: the law of diminishing marginal returns.',
    xLabel: 'Units of variable input (labour)',
    yLabel: 'Units of output, marginal product',
    curves: [spline('mp', 'MP', COL.supply, sample(f, [10, 25, 40, 55, 70, 85]))],
    annotatedPoints: [dot(P(40, 70), '', { xl: 'L_1' })],
    textLabels: [txt('rising', 20, 76, 'increasing\nmarginal returns'), txt('falling', 82, 70, 'diminishing\nmarginal returns')],
  });
})();

// Tragakes Fig 2.10, bottom panel
const marginalCostSupply = (() => {
  const f = (x: number) => 25 + 0.03 * (x - 40) ** 2;
  return diagram({
    title: 'Marginal cost and the firm\'s supply curve',
    summary: 'Diminishing marginal returns make marginal cost rise beyond its minimum; the rising part of the MC curve is the firm\'s supply curve.',
    xLabel: 'Output (Q)',
    yLabel: 'Marginal cost',
    curves: [
      spline('mc', 'MC', COL.mc, sample(f, [10, 25, 40, 55, 70, 82]), { labelPosition: 'start' }),
      spline('supply', 'S', COL.supply, sample(f, [40, 55, 70, 82]), { width: 4 }),
    ],
    annotatedPoints: [dot(P(40, 25), '', { xl: 'Q_1' })],
    textLabels: [txt('note', 82, 92, 'increasing\nmarginal costs')],
  });
})();

// ---------- Equilibrium ----------

// Tragakes Fig 2.11
const equilibrium = (() => {
  const D = lineAB(95, -1, 15, 85);
  const S = lineAB(5, 1, 10, 82);
  const E = meet(D, S);
  return diagram({
    title: 'Market equilibrium',
    summary: 'Equilibrium is where demand meets supply: above the equilibrium price there is a surplus (excess supply), below it a shortage (excess demand).',
    curves: [line('demand', 'D', COL.demand, D), line('supply', 'S', COL.supply, S)],
    annotatedPoints: [
      dot(E, 'E', { xl: 'Q_e', yl: 'P_e', pos: 'right' }),
      dot(onY(D, 72), ''), dot(onY(S, 72), ''),
      dot(onY(S, 28), ''), dot(onY(D, 28), ''),
    ],
    arrows: [
      arw('surplus', onY(D, 72), onY(S, 72), { heads: 'none', strokeDasharray: '5,4', label: 'surplus' }),
      arw('shortage', onY(S, 28), onY(D, 28), { heads: 'none', strokeDasharray: '5,4', label: 'shortage' }),
    ],
  });
})();

const baseD = lineAB(95, -1, 15, 80);
const baseS = lineAB(5, 1, 10, 85);

// Tragakes Fig 2.12a
const demandIncrease = (() => {
  const D2 = clipX(moved(baseD, 20), 35, 92);
  const E1 = meet(baseD, baseS);
  const E2 = meet(D2, baseS);
  return diagram({
    title: 'Increase in demand',
    summary: 'An increase in demand shifts D_1 to D_2; at the old price P_1 there is a shortage (a to b), so price rises to a new equilibrium c with higher price P_2 and quantity Q_2.',
    curves: [line('demand-1', 'D_1', COL.demand, baseD), line('demand-2', 'D_2', COL.demand, D2), line('supply', 'S', COL.supply, baseS)],
    annotatedPoints: [
      dot(E1, 'a', { xl: 'Q_1', pos: 'left' }),
      dot(E2, 'c', { xl: 'Q_2', yl: 'P_2', pos: 'top' }),
      dot(onY(D2, E1.y), 'b', { yl: 'P_1', pos: 'top-right' }),
    ],
    arrows: [hShift('shift-1', baseD, D2, 72), hShift('shift-2', baseD, D2, 28)],
  });
})();

// Tragakes Fig 2.12b
const demandDecrease = (() => {
  const D3 = clipX(moved(baseD, -20), 4, 60);
  const E1 = meet(baseD, baseS);
  const E3 = meet(D3, baseS);
  return diagram({
    title: 'Decrease in demand',
    summary: 'A decrease in demand shifts D_1 to D_3; at the old price P_1 there is a surplus (b to a), so price falls to a new equilibrium c with lower price P_3 and quantity Q_3.',
    curves: [line('demand-1', 'D_1', COL.demand, baseD), line('demand-3', 'D_3', COL.demand, D3), line('supply', 'S', COL.supply, baseS)],
    annotatedPoints: [
      dot(E1, 'a', { xl: 'Q_1', yl: 'P_1', pos: 'top-right' }),
      dot(E3, 'c', { xl: 'Q_3', yl: 'P_3', pos: 'bottom-right' }),
      dot(onY(D3, E1.y), 'b', { pos: 'bottom-left' }),
    ],
    arrows: [hShift('shift-1', baseD, D3, 70), hShift('shift-2', baseD, D3, 30)],
  });
})();

const baseD2 = lineAB(95, -1, 15, 85);
const baseS2 = lineAB(5, 1, 10, 80);

// Tragakes Fig 2.13a
const supplyIncrease = (() => {
  const S2 = clipX(moved(baseS2, 20), 30, 92);
  const E1 = meet(baseD2, baseS2);
  const E2 = meet(baseD2, S2);
  return diagram({
    title: 'Increase in supply',
    summary: 'An increase in supply shifts S_1 to S_2; at the old price P_1 there is a surplus (a to b), so price falls to a new equilibrium c with lower price P_2 and higher quantity Q_2.',
    curves: [line('demand', 'D', COL.demand, baseD2), line('supply-1', 'S_1', COL.supply, baseS2), line('supply-2', 'S_2', COL.supply, S2)],
    annotatedPoints: [
      dot(E1, 'a', { xl: 'Q_1', pos: 'top' }),
      dot(E2, 'c', { xl: 'Q_2', yl: 'P_2', pos: 'right' }),
      dot(onY(S2, E1.y), 'b', { yl: 'P_1', pos: 'top-left' }),
    ],
    arrows: [hShift('shift-1', baseS2, S2, 72), hShift('shift-2', baseS2, S2, 24)],
  });
})();

// Tragakes Fig 2.13b
const supplyDecrease = (() => {
  const S3 = clipX(moved(baseS2, -20), 2, 60);
  const E1 = meet(baseD2, baseS2);
  const E3 = meet(baseD2, S3);
  return diagram({
    title: 'Decrease in supply',
    summary: 'A decrease in supply shifts S_1 to S_3; at the old price P_1 there is a shortage (b to a), so price rises to a new equilibrium c with higher price P_3 and lower quantity Q_3.',
    curves: [line('demand', 'D', COL.demand, baseD2), line('supply-1', 'S_1', COL.supply, baseS2), line('supply-3', 'S_3', COL.supply, S3)],
    annotatedPoints: [
      dot(E1, 'a', { xl: 'Q_1', yl: 'P_1', pos: 'right' }),
      dot(E3, 'c', { xl: 'Q_3', yl: 'P_3', pos: 'top' }),
      dot(onY(S3, E1.y), 'b', { pos: 'top-left' }),
    ],
    arrows: [hShift('shift-1', baseS2, S3, 74), hShift('shift-2', baseS2, S3, 34)],
  });
})();

// extra figure on p109: an increase in supply with numbers on the axes
const supplyIncreaseNumbers = (() => {
  // D: P = 12 - Q, S_1: P = 2 + 2Q/3, S_2: P = 0.6(Q - 4); drawn with x = 5.5Q, y = 6P
  const sx = 5.5;
  const sy = 6;
  const D: Line = [P(0, 12 * sy), P(11 * sx, 1 * sy)];
  const S1: Line = [P(0, 2 * sy), P(14 * sx, (2 + 28 / 3) * sy)];
  const S2: Line = [P(4 * sx, 0), P(16 * sx, 7.2 * sy)];
  const E1 = meet(D, S1);
  const E2 = meet(D, S2);
  return diagram({
    title: 'Increase in supply: a worked example',
    summary: 'Supply increases from S_1 (P = 2 + 2Q/3) to S_2 (P = 0.6Q - 2.4) with demand P = 12 - Q: equilibrium moves from Q = 6, P = 6 to Q = 9, P = 3.',
    curves: [line('demand', 'D', COL.demand, D), line('supply-1', 'S_1', COL.supply, S1), line('supply-2', 'S_2', COL.supply, S2)],
    annotatedPoints: [
      dot(E1, '', { xl: '6', yl: '6' }),
      dot(E2, '', { xl: '9', yl: '3' }),
      dot(D[0], '', { yl: '12' }),
      dot(S1[0], '', { yl: '2' }),
      dot(S2[0], '', { xl: '4' }),
    ],
    arrows: [hShift('shift', S1, S2, 40)],
  });
})();

// Tragakes Fig 2.14a
const freeGood = diagram({
  title: 'Free good',
  summary: 'A free good: at a zero price the quantity supplied exceeds the quantity demanded, so the curves never meet at a positive price and the good has no price.',
  curves: [
    line('demand', 'D', COL.demand, [P(38, 0), P(8, 70)]),
    line('supply', 'S', COL.supply, [P(58, 0), P(82, 72)]),
  ],
  textLabels: [txt('note', 48, 88, 'at P = 0, quantity supplied exceeds quantity demanded')],
});

// Tragakes Fig 2.16a
const priceSignalDemand = (() => {
  const S = lineAB(5, 1, 15, 80);
  const D1 = lineAB(100, -1.3, 15, 70);
  const D2 = clipX(moved(D1, 30), 40, 95);
  const A = meet(D1, S);
  const C = meet(D2, S);
  const B = onY(D2, A.y);
  return diagram({
    title: 'Price as a signal and incentive: increase in demand',
    summary: 'After demand rises from D_1 to D_2 there is a shortage (excess demand) at P_1; the higher price signals producers to supply more (A to C) and consumers to buy less (B to C) until equilibrium at P_2.',
    curves: [line('demand-1', 'D_1', COL.demand, D1), line('demand-2', 'D_2', COL.demand, D2), line('supply', 'S', COL.supply, S)],
    annotatedPoints: [
      dot(A, 'A', { xl: 'Q_1', yl: 'P_1', pos: 'top' }),
      dot(C, 'C', { xl: 'Q_3', yl: 'P_2', pos: 'top' }),
      dot(B, 'B', { xl: 'Q_2', pos: 'top-right' }),
    ],
    arrows: [
      along('supply-response', S, A.x + 3, C.x - 3, 4),
      along('demand-response', D2, B.x - 3, C.x + 3, 4),
      brace('shortage', P(A.x + 1.5, A.y - 1.5), P(B.x - 1.5, A.y - 1.5), 'shortage =\nexcess demand', 'right'),
    ],
  });
})();

// Tragakes Fig 2.16b
const priceSignalLabour = (() => {
  const D = lineAB(100, -1, 25, 90);
  const S1 = lineAB(-10, 1.4, 20, 62);
  const S2 = clipX(moved(S1, 35), 55, 95);
  const A = meet(D, S1);
  const C = meet(D, S2);
  const B = onY(S2, A.y);
  return diagram({
    title: 'Price as a signal and incentive: increase in labour supply',
    summary: 'When labour supply rises from S_1 to S_2 there is a surplus (excess supply) of labour at wage W_1; the wage falls to W_2, so firms hire more and fewer workers offer labour, reaching equilibrium at C.',
    xLabel: 'Quantity of labour',
    yLabel: 'Wage (W)',
    curves: [line('demand', 'D', COL.demand, D), line('supply-1', 'S_1', COL.supply, S1), line('supply-2', 'S_2', COL.supply, S2)],
    annotatedPoints: [
      dot(A, 'A', { xl: 'Q_1', yl: 'W_1', pos: 'top' }),
      dot(C, 'C', { xl: 'Q_3', yl: 'W_2', pos: 'left' }),
      dot(B, 'B', { xl: 'Q_2', pos: 'right' }),
    ],
    arrows: [
      along('demand-response', D, A.x + 3, C.x - 3, 4),
      along('supply-response', S2, B.x - 2, C.x + 2, -4),
      brace('surplus', P(A.x + 1.5, A.y + 1.5), P(B.x - 1.5, A.y + 1.5), 'excess supply =\nsurplus'),
    ],
  });
})();

// Tragakes Fig 2.17
const surplus = (() => {
  const D = lineAB(88, -0.9, 0, 85);
  const S = lineAB(15, 0.9, 0, 80);
  const E = meet(D, S);
  return diagram({
    title: 'Consumer and producer surplus',
    summary: 'At the competitive equilibrium, marginal benefit equals marginal cost (MB = MC), so social surplus (consumer plus producer surplus) is maximised: allocative efficiency.',
    curves: [line('demand', 'D = MB', COL.demand, D), line('supply', 'S = MC', COL.supply, S)],
    shadedRegions: [
      area('cs', 'consumer\nsurplus', FILL.cs, [D[0], E, P(0, E.y)]),
      area('ps', 'producer\nsurplus', FILL.ps, [S[0], E, P(0, E.y)]),
    ],
    annotatedPoints: [dot(E, '', { xl: 'Q_e', yl: 'P_e' })],
    textLabels: [txt('allocative-efficiency', 80, 64, 'Allocative efficiency:\nat market equilibrium\nMB = MC and social\nsurplus is maximum')],
  });
})();

// Tragakes Fig 2.18a
const surplusCalc = (() => {
  // D from (0, 6.5) to (4.5, 3); S from (0, 1) to (4.5, 3); drawn with x = 11Q, y = 12P
  const D: Line = [P(0, 78), P(77, 78 - (3.5 / 4.5) * 7 * 12)];
  const S: Line = [P(0, 12), P(77, 12 + (2 / 4.5) * 7 * 12)];
  const E = meet(D, S);
  return diagram({
    title: 'Calculating consumer and producer surplus',
    summary: 'Consumer surplus = 1/2 x 4.5 x (6.5 - 3) = $7.875 and producer surplus = 1/2 x 4.5 x (3 - 1) = $4.50; social surplus is their sum, $12.375.',
    xLabel: 'Units of good X',
    yLabel: 'Price ($)',
    curves: [line('demand', 'D = MB', COL.demand, D), line('supply', 'S = MC', COL.supply, S)],
    shadedRegions: [
      area('cs', 'CS', FILL.cs, [D[0], E, P(0, E.y)]),
      area('ps', 'PS', FILL.ps, [S[0], E, P(0, E.y)]),
    ],
    annotatedPoints: [dot(E, '', { xl: '4.5', yl: '3' }), dot(D[0], '', { yl: '6.5' }), dot(S[0], '', { yl: '1' })],
  });
})();

// Tragakes Fig 2.18b
const surplusTrapezium = (() => {
  // D: P = 6.5 - 0.875Q; S: P = 1.5(Q - 2); equilibrium Q = 4, P = 3; drawn with x = 11Q, y = 12P
  const D: Line = [P(0, 78), P(77, (6.5 - 0.875 * 7) * 12)];
  const S: Line = [P(22, 0), P(62, 1.5 * (62 / 11 - 2) * 12)];
  const E = meet(D, S);
  return diagram({
    title: 'Producer surplus as a trapezium',
    summary: 'When supply starts on the quantity axis, producer surplus is a trapezium: 1/2 x (a + b) x c = 1/2 x (4 + 2) x 3 = $9; consumer surplus is the triangle above P = 3.',
    xLabel: 'Units of good Y',
    yLabel: 'Price ($)',
    curves: [line('demand', 'D = MB', COL.demand, D), line('supply', 'S = MC', COL.supply, S)],
    shadedRegions: [
      area('cs', 'CS', FILL.cs, [D[0], E, P(0, E.y)]),
      area('ps', 'PS', FILL.ps, [P(0, 0), S[0], E, P(0, E.y)]),
    ],
    annotatedPoints: [dot(E, '', { xl: '4', yl: '3' }), dot(D[0], '', { yl: '6.5' }), dot(S[0], '', { xl: '2' })],
    textLabels: [
      txt('a', E.x / 2, E.y + 3, 'a'),
      txt('b', S[0].x / 2, 3, 'b'),
      txt('c', E.x + 3, E.y / 2, 'c'),
    ],
  });
})();

export const DEMAND_SUPPLY_TEMPLATES: DiagramTemplate[] = [
  micro({ id: 'micro-demand-curve', name: 'Demand curve', description: 'A single downward-sloping demand curve with one price-quantity combination marked.', topic: 'Demand', keywords: ['demand', 'demand curve', 'law of demand', 'individual demand', 'downward sloping'], data: indDemand }),
  micro({ id: 'micro-market-demand-sum', name: 'Market demand (sum of individual demands)', description: 'Two individual demand curves added horizontally to give the market demand curve.', topic: 'Demand', keywords: ['market demand', 'horizontal sum', 'individual demand'], data: marketDemand }),
  micro({ id: 'micro-demand-shifts', name: 'Shifts in demand', description: 'The demand curve shifting right (an increase in demand) and left (a decrease), compared at the same price.', topic: 'Demand', keywords: ['shift', 'increase in demand', 'decrease in demand', 'determinants', 'income', 'tastes'], data: demandShifts }),
  micro({ id: 'micro-demand-movement-along', name: 'Movement along a demand curve', description: 'A fall in price moves consumers along the demand curve from A to B: a change in quantity demanded.', topic: 'Demand', keywords: ['movement along', 'quantity demanded', 'price change'], data: movementAlongDemand }),
  micro({ id: 'micro-supply-curve', name: 'Supply curve', description: 'A single upward-sloping supply curve with one price-quantity combination marked.', topic: 'Supply', keywords: ['supply', 'supply curve', 'law of supply', 'firm supply', 'upward sloping'], data: firmSupply }),
  micro({ id: 'micro-market-supply-sum', name: 'Market supply (sum of firms\' supplies)', description: 'Two firms\' supply curves added horizontally to give the market supply curve.', topic: 'Supply', keywords: ['market supply', 'horizontal sum'], data: marketSupply }),
  micro({ id: 'micro-supply-vertical', name: 'Vertical supply curve', description: 'A perfectly inelastic, vertical supply curve for a good whose quantity is fixed.', topic: 'Supply', keywords: ['vertical supply', 'fixed supply', 'perfectly inelastic'], data: verticalSupply }),
  micro({ id: 'micro-supply-movement-along', name: 'Movement along a supply curve', description: 'A rise in price moves firms along the supply curve from A to B: a change in quantity supplied.', topic: 'Supply', keywords: ['movement along', 'quantity supplied', 'price change'], data: movementAlongSupply }),
  micro({ id: 'micro-supply-shifts', name: 'Shifts in supply', description: 'The supply curve shifting right (an increase in supply) and left (a decrease), compared at the same price.', topic: 'Supply', keywords: ['shift', 'increase in supply', 'decrease in supply', 'costs of production', 'technology'], data: supplyShifts }),
  micro({ id: 'micro-marginal-product', name: 'Marginal product (diminishing returns)', description: 'Marginal product of labour rising then falling as more labour is added: diminishing marginal returns.', topic: 'Supply', keywords: ['marginal product', 'diminishing marginal returns', 'short run'], data: marginalProduct }),
  micro({ id: 'micro-marginal-cost-supply', name: 'Marginal cost and the supply curve', description: 'The U-shaped marginal cost curve, whose rising section is the firm\'s supply curve.', topic: 'Supply', keywords: ['marginal cost', 'supply curve', 'diminishing returns'], data: marginalCostSupply }),
  micro({ id: 'micro-market-equilibrium', name: 'Market equilibrium', description: 'Demand and supply meeting at the equilibrium price and quantity, with a surplus above it and a shortage below it.', topic: 'Competitive market equilibrium', keywords: ['equilibrium', 'surplus', 'shortage', 'excess demand', 'excess supply'], data: equilibrium }),
  micro({ id: 'micro-demand-increase', name: 'Increase in demand', description: 'Demand shifts right, raising the equilibrium price and quantity.', topic: 'Competitive market equilibrium', keywords: ['shift', 'increase in demand', 'new equilibrium', 'higher price'], data: demandIncrease }),
  micro({ id: 'micro-demand-decrease', name: 'Decrease in demand', description: 'Demand shifts left, lowering the equilibrium price and quantity.', topic: 'Competitive market equilibrium', keywords: ['shift', 'decrease in demand', 'new equilibrium', 'lower price'], data: demandDecrease }),
  micro({ id: 'micro-supply-increase', name: 'Increase in supply', description: 'Supply shifts right, lowering the equilibrium price and raising quantity.', topic: 'Competitive market equilibrium', keywords: ['shift', 'increase in supply', 'new equilibrium', 'lower price'], data: supplyIncrease }),
  micro({ id: 'micro-supply-decrease', name: 'Decrease in supply', description: 'Supply shifts left, raising the equilibrium price and lowering quantity.', topic: 'Competitive market equilibrium', keywords: ['shift', 'decrease in supply', 'new equilibrium', 'higher price'], data: supplyDecrease }),
  micro({ id: 'micro-supply-increase-numeric', name: 'Increase in supply (with numbers)', description: 'A supply increase with values on the axes, for calculating the change in equilibrium price and quantity.', topic: 'Competitive market equilibrium', hl: true, keywords: ['calculation', 'linear equations', 'increase in supply', 'equilibrium'], data: supplyIncreaseNumbers }),
  micro({ id: 'micro-free-good', name: 'Free good', description: 'Supply exceeds demand at a zero price, so the good is free.', topic: 'Competitive market equilibrium', keywords: ['free good', 'economic good', 'scarcity', 'zero price'], data: freeGood }),
  micro({ id: 'micro-price-signal-demand', name: 'Price as a signal (demand rises)', description: 'A rise in demand creates a shortage at the old price, and the higher price rations the good and draws out more supply.', topic: 'Competitive market equilibrium', keywords: ['price mechanism', 'signal', 'incentive', 'rationing', 'shortage'], data: priceSignalDemand }),
  micro({ id: 'micro-price-signal-labour', name: 'Price as a signal (labour supply rises)', description: 'A rise in labour supply creates a surplus of labour at the old wage, which then falls to a new equilibrium.', topic: 'Competitive market equilibrium', keywords: ['price mechanism', 'labour market', 'wage', 'surplus', 'signal'], data: priceSignalLabour }),
  micro({ id: 'micro-consumer-producer-surplus', name: 'Consumer and producer surplus', description: 'Consumer and producer surplus at a competitive equilibrium where MB = MC and social surplus is maximised.', topic: 'Competitive market equilibrium', keywords: ['consumer surplus', 'producer surplus', 'social surplus', 'allocative efficiency', 'MB = MC'], data: surplus }),
  micro({ id: 'micro-surplus-calculation', name: 'Calculating consumer and producer surplus', description: 'Consumer and producer surplus as triangles with values on the axes, ready for area calculations.', topic: 'Competitive market equilibrium', hl: true, keywords: ['calculation', 'consumer surplus', 'producer surplus', 'area of triangle'], data: surplusCalc }),
  micro({ id: 'micro-surplus-trapezium', name: 'Producer surplus as a trapezium', description: 'Producer surplus as a trapezium when the supply curve starts on the quantity axis.', topic: 'Competitive market equilibrium', hl: true, keywords: ['calculation', 'producer surplus', 'trapezium', 'area'], data: surplusTrapezium }),
];
