// Market failure III: market power (HL). Costs, revenues and profit maximisation,
// perfect competition, monopoly and natural monopoly, monopolistic competition
// and oligopoly (cartels).
import type { DiagramTemplate } from '../types';
import {
  COL, FILL, P, area, argMin, arw, clipX, diagram, dot, horiz, line, lineAB, meet, micro, onX, sampleFn, spline, txt, vert,
} from './kit';
import type { Line } from './kit';

const PCR = 'Price, costs, revenue';
const OUTPUT = 'Output (Q)';

// ---------- Short-run cost model ----------
// AVC = a - bq + cq^2, AC = AVC + F/q, MC = a - 2bq + 3cq^2 (from TC = F + aq - bq^2 + cq^3),
// so MC cuts AC exactly at AC's minimum.
const A0 = 46;
const B0 = 0.8;
const C0 = 0.01;
const F0 = 600;
const mc = (q: number) => A0 - 2 * B0 * q + 3 * C0 * q * q;
const ac = (q: number) => A0 - B0 * q + C0 * q * q + F0 / q;
const acSlope = (q: number) => -B0 + 2 * C0 * q - F0 / (q * q);
const MC_MIN = (2 * B0) / (6 * C0);
const AC_MIN = argMin(ac, 20, 90);

/** Output on the rising part of MC where MC equals the line A - Bq (B = 0 for a horizontal price). */
function qMcEquals(A: number, B: number) {
  const qa = 3 * C0;
  const qb = B - 2 * B0;
  const qc = A0 - A;
  return (-qb + Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa);
}

/** MC and AC as splines through exact samples, including the given outputs. */
function costCurves(extra: number[] = [], acLabel = 'AC') {
  return [
    spline('mc', 'MC', COL.mc, sampleFn(mc, 12, 74, [MC_MIN, AC_MIN, ...extra])),
    spline('ac', acLabel, COL.atc, sampleFn(ac, 13, 86, [AC_MIN, ...extra])),
  ];
}

/** Thin dashed divider that is not a drop line (e.g. separating two ranges of output). */
const divider = (id: string, x: number, y1: number) => vert(id, '', COL.neutral, x, 0, y1, { width: 1, strokeDasharray: '4,4' });

// ---------- Costs ----------

// Tragakes Fig 7.3
const shortRunCosts = diagram({
  title: 'Marginal and average cost in the short run',
  summary: 'Diminishing marginal returns make MC and AC U-shaped in the short run; MC cuts AC at AC\'s minimum point.',
  xLabel: OUTPUT,
  yLabel: 'Costs',
  curves: costCurves(),
  annotatedPoints: [dot(P(AC_MIN, ac(AC_MIN)), 'minimum AC', { xl: 'Q_1', pos: 'bottom-right' })],
});

/** A long-run AC curve with short-run AC curves tangent to it at the given outputs. */
function srac(L: (q: number) => number, dL: (q: number) => number, qi: number, s: number) {
  return (q: number) => L(qi) + dL(qi) * (q - qi) + s * (q - qi) * (q - qi);
}

// Tragakes Fig 7.4a
const lracEnvelope = (() => {
  const L = (q: number) => 30 + 0.012 * (q - 50) ** 2;
  const dL = (q: number) => 0.024 * (q - 50);
  const qs = [14, 26, 38, 50, 62, 74, 86];
  const s = 0.1;
  const curves = qs.map((qi, i) => {
    const f = srac(L, dL, qi, s);
    const lo = Math.max(5, qi - 8);
    const hi = Math.min(95, qi + 9);
    return spline(`srac-${i + 1}`, `SRAC_${i + 1}`, COL.atc, sampleFn(f, lo, hi, [qi], 5), { fontSize: 11 });
  });
  return diagram({
    title: 'Long-run average cost curve (envelope of SRAC curves)',
    summary: 'The LRAC curve is the envelope of the short-run average cost curves: each SRAC touches LRAC at one point, showing the lowest cost of each output when all inputs can vary.',
    xLabel: OUTPUT,
    yLabel: 'Costs',
    curves: [spline('lrac', 'LRAC', COL.lrac, sampleFn(L, 5, 95, [50, ...qs], 7)), ...curves],
  });
})();

// Tragakes Fig 7.4b
const lracScale = (() => {
  const L = (q: number) => 30 + 0.012 * (q - 50) ** 2;
  return diagram({
    title: 'Economies and diseconomies of scale',
    summary: 'LRAC falls while the firm enjoys economies of scale, reaches its minimum, and rises when diseconomies of scale set in.',
    xLabel: OUTPUT,
    yLabel: 'Costs',
    curves: [spline('lrac', 'LRAC', COL.lrac, sampleFn(L, 6, 94, [50], 7)), divider('minimum', 50, 82)],
    textLabels: [txt('eos', 34, 68, 'economies\nof scale'), txt('dos', 66, 68, 'diseconomies\nof scale')],
  });
})();

// ---------- Revenue ----------

// Tragakes Fig 7.1a
const tePc = diagram({
  title: 'Total revenue with a constant price',
  summary: 'When the firm can sell any quantity at the market price, total revenue rises in a straight line from the origin: TR = P x Q.',
  xLabel: OUTPUT,
  yLabel: 'Total revenue',
  curves: [line('tr', 'TR', COL.total, [P(0, 0), P(88, 79.2)])],
});

// Tragakes Figs 7.1b, 7.7 and 7.12a
const arPc = diagram({
  title: 'Demand and revenue in perfect competition',
  summary: 'A perfectly competitive firm is a price taker: it faces a perfectly elastic demand curve at the market price, so P = MR = AR = D.',
  xLabel: OUTPUT,
  yLabel: 'Price, revenue',
  curves: [horiz('demand', 'P = MR = AR = D', COL.demand, 40, 0, 70)],
  annotatedPoints: [dot(P(0, 40), '', { yl: 'P' })],
});

// Tragakes Figs 7.2a and 7.13a
const teFalling = (() => {
  const tr = (q: number) => 2.4 * q - 0.018 * q * q;
  const qMax = 2.4 / 0.036;
  return diagram({
    title: 'Total revenue when price falls with output',
    summary: 'With a downward-sloping demand curve, total revenue rises, reaches a maximum where MR = 0 (unit elastic demand), and then falls.',
    xLabel: OUTPUT,
    yLabel: 'Total revenue',
    curves: [spline('tr', 'TR', COL.total, sampleFn(tr, 0, 92, [qMax], 8))],
    annotatedPoints: [dot(P(qMax, tr(qMax)), 'maximum TR', { xl: 'Q_1', pos: 'top' })],
    textLabels: [txt('elastic', 30, 20, 'PED > 1'), txt('inelastic', 82, 20, 'PED < 1')],
  });
})();

// Tragakes Figs 7.2b and 7.13b
const arMrFalling = (() => {
  const AR = lineAB(72, -0.6, 0, 95);
  const MR = lineAB(72, -1.2, 0, 92);
  const q0 = 60;
  return diagram({
    title: 'Average and marginal revenue when price falls with output',
    summary: 'When demand slopes down, P = AR = D and MR falls twice as steeply from the same intercept; MR is zero at the output where total revenue is maximised, and negative beyond it.',
    xLabel: OUTPUT,
    yLabel: 'Price, revenue',
    yAxis: { label: 'Price, revenue', min: -45, max: 85 },
    curves: [line('demand', 'P = AR = D', COL.demand, AR), line('mr', 'MR', COL.mr, MR)],
    annotatedPoints: [dot(onX(AR, q0), '', { xl: 'Q_1' })],
    textLabels: [txt('note', 36, -20, 'MR = 0 where TR\nis maximum')],
  });
})();

// ---------- Profit maximisation ----------

// Tragakes Fig 7.5a
const profitMaxConstant = (() => {
  const p = 60;
  const q = qMcEquals(p, 0);
  return diagram({
    title: 'Profit maximisation: MR = MC with a constant price',
    summary: 'Profit is maximised where MR = MC: below Q_πmax each extra unit adds more to revenue than to cost (Q_1), beyond it each unit adds more to cost (Q_2).',
    xLabel: OUTPUT,
    yLabel: 'Costs, revenue',
    curves: [spline('mc', 'MC', COL.mc, sampleFn(mc, 12, 74, [MC_MIN, q])), horiz('mr', 'MR', COL.mr, p, 0, 88)],
    annotatedPoints: [
      dot(P(45, p), '', { xl: 'Q_1' }),
      dot(P(q, p), '', { xl: 'Q_{πmax}' }),
      dot(P(72, p), '', { xl: 'Q_2' }),
    ],
    textLabels: [txt('rule', 30, 88, 'profit is maximised\nwhere MR = MC')],
  });
})();

// Tragakes Fig 7.5b
const profitMaxFalling = (() => {
  const MR = lineAB(100, -1.6, 0, 62.5);
  const q = qMcEquals(100, 1.6);
  return diagram({
    title: 'Profit maximisation: MR = MC when price falls with output',
    summary: 'With a downward-sloping MR curve, profit is still maximised at the output where MR = MC.',
    xLabel: OUTPUT,
    yLabel: 'Costs, revenue',
    curves: [spline('mc', 'MC', COL.mc, sampleFn(mc, 12, 74, [MC_MIN, q, 55])), line('mr', 'MR', COL.mr, MR)],
    annotatedPoints: [
      dot(onX(MR, 28), '', { xl: 'Q_1' }),
      dot(P(q, mc(q)), '', { xl: 'Q_{πmax}' }),
      dot(P(55, mc(55)), '', { xl: 'Q_2' }),
    ],
  });
})();

// ---------- Perfect competition ----------

/** Perfectly competitive firm at price p: MR = MC output, AC there and the profit/loss rectangle. */
function pcFirm(p: number, title: string, summary: string, n: string) {
  const q = qMcEquals(p, 0);
  const cost = ac(q);
  const regions = Math.abs(cost - p) < 0.3 ? [] : [area(
    cost < p ? 'profit' : 'loss',
    cost < p ? 'abnormal profit' : 'loss',
    cost < p ? FILL.profit : FILL.loss,
    [P(0, cost), P(q, cost), P(q, p), P(0, p)],
  )];
  // Left of where AC crosses the rectangle, so the label stays clear of it.
  regions.forEach(r => { r.labelPoint = P(9, (cost + p) / 2); });
  const normal = regions.length === 0;
  return diagram({
    title,
    summary,
    xLabel: OUTPUT,
    yLabel: PCR,
    curves: [...costCurves([q]), horiz('demand', `P_${n} = AR_${n}\n= MR_${n} = D_${n}`, COL.demand, p, 0, 78, { labelOffset: { x: -4, y: cost < p - 0.3 ? -28 : 30 } })],
    shadedRegions: regions,
    annotatedPoints: normal
      ? [dot(P(q, p), '', { xl: `Q_${n}`, yl: `P_${n} =\nAC_${n}` })]
      : [
        dot(P(q, p), cost < p ? 'a' : 'd', { xl: `Q_${n}`, yl: `P_${n}`, pos: cost < p ? 'top-right' : 'bottom-right' }),
        dot(P(q, cost), cost < p ? 'b' : 'c', { yl: `AC_${n}`, pos: cost < p ? 'bottom-right' : 'top-right' }),
      ],
  });
}

// Tragakes Fig 7.8a
const pcProfit = pcFirm(60, 'Perfect competition: abnormal profit (short run)', 'At P_1 the firm produces where MR = MC; price is above average cost, so it earns abnormal (supernormal) profit, shown by the shaded rectangle.', '1');
// Tragakes Figs 7.8b, 7.9a, 7.10a and 7.18a
const pcNormal = pcFirm(ac(AC_MIN), 'Perfect competition: normal profit (long-run equilibrium)', 'In long-run equilibrium P = MR = MC = minimum AC: the firm earns only normal profit and is both allocatively (P = MC) and productively (minimum AC) efficient.', '2');
// Tragakes Fig 7.8c
const pcLoss = pcFirm(37, 'Perfect competition: loss (short run)', 'At P_3 price is below average cost at the MR = MC output, so the firm makes a loss (shaded); it keeps producing in the short run while it covers variable costs.', '3');

// ---------- Monopoly and other price makers ----------

/** Price maker with linear demand P = A - Bq: MR = MC output, price, AC and profit or loss. */
function priceMaker(A: number, B: number, opts: { title: string; summary: string; acLabel?: string; labels?: boolean; profitLabel?: string; qLabel?: string }) {
  const D = lineAB(A, -B, 4, Math.min(90, (A - 6) / B));
  // MR stops short of the x axis so its label sits clear of the axis line.
  const MR = clipX(lineAB(A, -2 * B, 0, 100), 4, Math.min(90, (A - 7) / (2 * B)));
  const q = qMcEquals(A, 2 * B);
  const p = A - B * q;
  const cost = ac(q);
  const gap = p - cost;
  const regions = Math.abs(gap) < 0.4 ? [] : [area(
    gap > 0 ? 'profit' : 'loss',
    gap > 0 ? (opts.profitLabel ?? 'abnormal profit') : 'loss',
    gap > 0 ? FILL.profit : FILL.loss,
    [P(0, cost), P(q, cost), P(q, p), P(0, p)],
  )];
  // Near the y axis, clear of the AC and MR curves crossing the rectangle.
  regions.forEach(r => { r.labelPoint = P(9, (cost + p) / 2); });
  const points = [
    dot(P(q, p), opts.labels ? 'a' : '', { xl: opts.qLabel ?? 'Q_e', yl: 'P_e', pos: 'top-right' }),
    dot(P(q, mc(q)), ''),
  ];
  if (regions.length) points.push(dot(P(q, cost), opts.labels ? 'b' : '', { yl: 'AC', pos: 'bottom-right' }));
  return diagram({
    title: opts.title,
    summary: opts.summary,
    xLabel: OUTPUT,
    yLabel: PCR,
    curves: [...costCurves([q], opts.acLabel), line('demand', 'D = AR', COL.demand, D), line('mr', 'MR', COL.mr, MR)],
    shadedRegions: regions,
    annotatedPoints: points,
  });
}

/** Linear demand tangent to AC at output q (normal profit; MR = MC there automatically). */
function tangentDemand(q: number) {
  const B = -acSlope(q);
  return { A: ac(q) + B * q, B };
}

// Natural-monopoly style LRAC: falls over a long range of output.
const NL = (q: number) => 15 + 900 / (q + 8) + 0.0012 * q * q;
const dNL = (q: number) => -900 / ((q + 8) * (q + 8)) + 0.0024 * q;
const NL_MIN = argMin(NL, 30, 95);

// Tragakes Fig 7.11
const scaleBarrier = (() => {
  const f2 = srac(NL, dNL, 20, 0.2);
  const f1 = srac(NL, dNL, 55, 0.03);
  const m2 = argMin(f2, 10, 40);
  const m1 = argMin(f1, 40, 80);
  return diagram({
    title: 'Economies of scale as a barrier to entry',
    summary: 'A large established firm (SRAC_1) produces at a much lower average cost than a small new entrant (SRAC_2), so the entrant cannot compete on price.',
    xLabel: OUTPUT,
    yLabel: 'Costs',
    curves: [
      spline('lrac', 'LRAC', COL.lrac, sampleFn(NL, 6, 94, [20, 55, NL_MIN], 8)),
      spline('srac-2', 'SRAC_2', COL.atc, sampleFn(f2, 12, 33, [20, m2], 5)),
      spline('srac-1', 'SRAC_1', COL.atc, sampleFn(f1, 40, 76, [55, m1], 5)),
    ],
    annotatedPoints: [dot(P(m2, f2(m2)), '', { yl: 'AC_2' }), dot(P(m1, f1(m1)), '', { yl: 'AC_1' })],
  });
})();

// Tragakes Fig 7.14a
const monopolyProfit = priceMaker(100, 0.8, {
  title: 'Monopoly: abnormal profit',
  summary: 'The monopolist produces Q_e where MR = MC and charges P_e from the demand curve; since price is above average cost it earns abnormal profit, which barriers to entry protect in the long run.',
});
// Tragakes Fig 7.14b
const monopolyNormal = (() => {
  const t = tangentDemand(35);
  return priceMaker(t.A, t.B, {
    title: 'Monopoly: normal profit',
    summary: 'If demand is just tangent to average cost at the MR = MC output, price equals average cost and the monopolist earns normal profit.',
  });
})();
// Tragakes Fig 7.14c
const monopolyLoss = priceMaker(70, 0.8, {
  title: 'Monopoly: loss',
  summary: 'If average cost is above demand at every output, the monopolist minimises its loss by producing where MR = MC; the shaded rectangle is the loss.',
});

// Tragakes Fig 7.15
const naturalMonopoly = (() => {
  const qStar = 45;
  const D: Line = [P(qStar - 23, NL(qStar) + 46), P(qStar + 13, NL(qStar) - 26)];
  const q1 = 28;
  return diagram({
    title: 'Natural monopoly',
    summary: 'Economies of scale are so large that LRAC is still falling where it meets market demand: one firm can supply the whole market (Q*) at a lower average cost (AC*) than two or more firms each supplying part of it (AC_1).',
    xLabel: OUTPUT,
    yLabel: 'Price, costs',
    curves: [spline('lrac', 'LRAC', COL.lrac, sampleFn(NL, 6, 94, [q1, qStar, NL_MIN], 8)), line('demand', 'D', COL.demand, D)],
    annotatedPoints: [
      dot(P(q1, NL(q1)), '', { xl: 'Q_1', yl: 'AC_1' }),
      dot(P(qStar, NL(qStar)), '', { xl: 'Q*', yl: 'AC*' }),
    ],
  });
})();

// Shared market for the monopoly versus perfect competition comparisons.
const MD = lineAB(90, -0.8, 0, 95);
// MC starts on the y axis so the producer surplus area is bounded by it; MR
// stops short of the x axis so its label sits clear of the axis line.
const MMC = lineAB(10, 0.8, 0, 95);
const MMR = lineAB(90, -1.6, 0, 52);
const Epc = meet(MD, MMC);
const qm = meet(MMR, MMC).x;
const Pm = onX(MD, qm);
const MCm = onX(MMC, qm);

// Tragakes Fig 7.16
const monopolyVsPc = diagram({
  title: 'Monopoly versus perfect competition: price and output',
  summary: 'A competitive industry produces Q_pc at P_pc where D = MC (point a); a monopoly with the same costs produces Q_m where MR = MC and charges the higher price P_m (point b).',
  xLabel: OUTPUT,
  yLabel: PCR,
  curves: [line('demand', 'D = MB', COL.demand, MD), line('mc', 'MC', COL.mc, MMC), line('mr', 'MR_m', COL.mr, MMR)],
  annotatedPoints: [
    dot(Epc, 'a', { xl: 'Q_pc', yl: 'P_pc', pos: 'top' }),
    dot(Pm, 'b', { xl: 'Q_m', yl: 'P_m', pos: 'top-right' }),
    dot(MCm, ''),
  ],
});

// Tragakes Fig 7.17b
const monopolyWelfare = diagram({
  title: 'Monopoly: consumer surplus, producer surplus and welfare loss',
  summary: 'Compared with perfect competition, monopoly transfers part of consumer surplus to the producer (higher price) and loses the shaded triangle as welfare (deadweight) loss because output is restricted to Q_m.',
  xLabel: OUTPUT,
  yLabel: PCR,
  curves: [line('demand', 'D = MB', COL.demand, MD), line('mc', 'MC', COL.mc, MMC), line('mr', 'MR_m', COL.mr, MMR)],
  shadedRegions: [
    { ...area('cs', 'consumer\nsurplus', FILL.cs, [P(0, 90), Pm, P(0, Pm.y)]), labelPoint: P(19, 68), fontSize: 11 },
    { ...area('ps', 'producer\nsurplus', FILL.ps, [P(0, Pm.y), Pm, MCm, P(0, 10)]), labelPoint: P(12, 42) },
    area('loss', '', FILL.loss, [Pm, Epc, MCm]),
  ],
  annotatedPoints: [
    dot(Epc, '', { xl: 'Q_pc', yl: 'P_pc' }),
    dot(Pm, '', { xl: 'Q_m', yl: 'P_m' }),
  ],
  textLabels: [txt('loss-label', 67, 47, 'welfare loss')],
  arrows: [arw('to-loss', P(61, 47.5), P(44, 50))],
});

// ---------- Monopolistic competition and oligopoly ----------

// Tragakes Fig 7.19
const demandStructures = diagram({
  title: 'Demand curves facing the firm in different market structures',
  summary: 'A perfectly competitive firm faces perfectly elastic demand; a monopolist faces the steep industry demand curve; a firm in monopolistic competition faces a downward-sloping but relatively elastic demand curve.',
  xLabel: OUTPUT,
  curves: [
    horiz('d-pc', 'D (perfect competition)', COL.demand, 32, 0, 56),
    line('d-monopoly', 'D (monopoly)', COL.demand, [P(24, 92), P(42, 14)]),
    line('d-mc', 'D (monopolistic\ncompetition)', COL.demand, [P(8, 74), P(60, 52)]),
  ],
});

// Tragakes Fig 7.20a
const mcProfit = priceMaker(80, 0.5, {
  title: 'Monopolistic competition: short-run abnormal profit',
  summary: 'In the short run a firm in monopolistic competition, facing a relatively elastic demand curve, produces where MR = MC and can earn abnormal profit.',
});
// Tragakes Fig 7.20b
const mcNormalSr = (() => {
  const t = tangentDemand(42);
  return priceMaker(t.A, t.B, {
    title: 'Monopolistic competition: normal profit',
    summary: 'When demand is tangent to average cost at the MR = MC output, the firm in monopolistic competition earns normal profit.',
  });
})();
// Tragakes Fig 7.20c
const mcLoss = priceMaker(58, 0.5, {
  title: 'Monopolistic competition: short-run loss',
  summary: 'If demand falls below average cost, the firm in monopolistic competition makes a loss at the MR = MC output; in the long run firms leave the industry.',
});

// Tragakes Fig 7.21
const mcLongRun = (() => {
  const qe = 42;
  const t = tangentDemand(qe);
  const D = lineAB(t.A, -t.B, 4, 90);
  const MR = clipX(lineAB(t.A, -2 * t.B, 0, 100), 4, Math.min(90, (t.A - 7) / (2 * t.B)));
  const pe = ac(qe);
  return diagram({
    title: 'Monopolistic competition: long-run equilibrium',
    summary: 'Entry and exit remove abnormal profit, so in the long run demand is tangent to ATC at the MR = MC output Q_e; price exceeds MC and output is below the minimum-ATC output Q_c (excess capacity).',
    xLabel: OUTPUT,
    yLabel: PCR,
    curves: [...costCurves([qe], 'ATC'), line('demand', 'D = AR', COL.demand, D), line('mr', 'MR', COL.mr, MR)],
    annotatedPoints: [
      dot(P(qe, pe), '', { xl: 'Q_e', yl: 'P_e' }),
      dot(P(qe, mc(qe)), ''),
      dot(P(AC_MIN, ac(AC_MIN)), '', { xl: 'Q_c' }),
    ],
    arrows: [arw('capacity', P(qe, 8), P(AC_MIN, 8), { style: 'brace', label: 'excess capacity' })],
  });
})();

// Tragakes Fig 7.23
const cartel = priceMaker(100, 0.8, {
  title: 'Price-fixing cartel: joint profit maximisation',
  summary: 'Firms in a cartel act together like a monopolist: they restrict total output to Q_πmax where MR = MC and charge P_e, earning the shaded abnormal profit (a to b per unit).',
  labels: true,
  profitLabel: 'profit',
  qLabel: 'Q_{πmax}',
});

const costs = { topic: 'Costs, revenues and profit', hl: true } as const;
const pc = { topic: 'Perfect competition', hl: true } as const;
const mono = { topic: 'Monopoly', hl: true } as const;
const imperfect = { topic: 'Monopolistic competition and oligopoly', hl: true } as const;

export const MARKET_POWER_TEMPLATES: DiagramTemplate[] = [
  // Costs, revenues and profit
  micro({ id: 'micro-short-run-costs', name: 'Short-run MC and AC', description: 'U-shaped marginal and average cost curves with MC cutting AC at its minimum.', ...costs, keywords: ['marginal cost', 'average cost', 'mc', 'ac', 'atc', 'cost curves', 'short run', 'diminishing marginal returns', 'theory of the firm'], data: shortRunCosts }),
  micro({ id: 'micro-lrac-envelope', name: 'LRAC and SRAC curves', description: 'The long-run average cost curve as the envelope of short-run average cost curves.', ...costs, keywords: ['lrac', 'srac', 'long run average cost', 'long run', 'envelope', 'cost curves'], data: lracEnvelope }),
  micro({ id: 'micro-economies-of-scale', name: 'Economies and diseconomies of scale', description: 'A U-shaped LRAC curve with economies of scale before its minimum and diseconomies after.', ...costs, keywords: ['economies of scale', 'diseconomies of scale', 'lrac', 'long run', 'minimum efficient scale'], data: lracScale }),
  micro({ id: 'micro-total-revenue-constant-price', name: 'Total revenue: constant price', description: 'A straight-line total revenue curve for a price-taking firm.', ...costs, keywords: ['total revenue', 'tr', 'price taker', 'perfect competition', 'revenue curves'], data: tePc }),
  micro({ id: 'micro-revenue-perfect-competition', name: 'Demand and revenue in perfect competition', description: 'The perfectly elastic demand curve facing a price taker: P = MR = AR = D.', ...costs, keywords: ['perfect competition', 'price taker', 'mr', 'ar', 'marginal revenue', 'average revenue', 'perfectly elastic demand'], data: arPc }),
  micro({ id: 'micro-total-revenue-falling-price', name: 'Total revenue: price falls with output', description: 'Total revenue rising to a maximum where MR = 0 and then falling.', ...costs, keywords: ['total revenue', 'tr', 'price maker', 'monopoly', 'mr = 0', 'ped', 'revenue maximisation'], data: teFalling }),
  micro({ id: 'micro-ar-mr-falling-price', name: 'Average and marginal revenue: price maker', description: 'A downward-sloping AR (demand) curve with MR falling twice as steeply and becoming negative.', ...costs, keywords: ['marginal revenue', 'average revenue', 'mr', 'ar', 'monopoly', 'price maker', 'negative mr'], data: arMrFalling }),
  micro({ id: 'micro-profit-max-constant-price', name: 'Profit maximisation (MR = MC): constant price', description: 'Profit maximised where a horizontal MR meets the rising MC curve.', ...costs, keywords: ['profit maximisation', 'mr = mc', 'perfect competition', 'marginal cost', 'marginal revenue'], data: profitMaxConstant }),
  micro({ id: 'micro-profit-max-falling-price', name: 'Profit maximisation (MR = MC): price maker', description: 'Profit maximised where a downward-sloping MR meets MC.', ...costs, keywords: ['profit maximisation', 'mr = mc', 'monopoly', 'price maker', 'marginal cost'], data: profitMaxFalling }),
  // Perfect competition
  micro({ id: 'micro-pc-abnormal-profit', name: 'Perfect competition: abnormal profit', description: 'A perfectly competitive firm earning short-run abnormal profit where P = MR = MC above AC.', ...pc, keywords: ['perfect competition', 'abnormal profit', 'supernormal profit', 'economic profit', 'short run', 'mr = mc', 'price taker'], data: pcProfit }),
  micro({ id: 'micro-pc-normal-profit', name: 'Perfect competition: normal profit (long run)', description: 'Long-run equilibrium of a perfectly competitive firm at minimum AC, with allocative and productive efficiency.', ...pc, keywords: ['perfect competition', 'normal profit', 'long run equilibrium', 'allocative efficiency', 'productive efficiency', 'p = mc'], data: pcNormal }),
  micro({ id: 'micro-pc-loss', name: 'Perfect competition: loss', description: 'A perfectly competitive firm making a short-run loss with price below AC.', ...pc, keywords: ['perfect competition', 'loss', 'economic loss', 'short run', 'mr = mc', 'shutdown'], data: pcLoss }),
  // Monopoly
  micro({ id: 'micro-economies-of-scale-barrier', name: 'Economies of scale as a barrier to entry', description: 'A large firm on a low SRAC versus a small entrant on a high SRAC along a falling LRAC.', ...mono, keywords: ['barrier to entry', 'economies of scale', 'lrac', 'srac', 'monopoly'], data: scaleBarrier }),
  micro({ id: 'micro-monopoly-abnormal-profit', name: 'Monopoly: abnormal profit', description: 'A monopolist producing where MR = MC, pricing from demand and earning abnormal profit.', ...mono, keywords: ['monopoly', 'abnormal profit', 'supernormal profit', 'mr = mc', 'price maker', 'barriers to entry'], data: monopolyProfit }),
  micro({ id: 'micro-monopoly-normal-profit', name: 'Monopoly: normal profit', description: 'A monopolist whose demand is tangent to AC, earning normal profit.', ...mono, keywords: ['monopoly', 'normal profit', 'mr = mc', 'price maker'], data: monopolyNormal }),
  micro({ id: 'micro-monopoly-loss', name: 'Monopoly: loss', description: 'A monopolist minimising a loss where MR = MC with AC above price.', ...mono, keywords: ['monopoly', 'loss', 'loss minimisation', 'mr = mc'], data: monopolyLoss }),
  micro({ id: 'micro-natural-monopoly', name: 'Natural monopoly', description: 'A falling LRAC meeting market demand, so one firm can supply the market more cheaply than several.', ...mono, keywords: ['natural monopoly', 'economies of scale', 'lrac', 'utilities', 'monopoly'], data: naturalMonopoly }),
  micro({ id: 'micro-monopoly-vs-perfect-competition', name: 'Monopoly versus perfect competition', description: 'Higher price and lower output under monopoly than under perfect competition with the same costs.', ...mono, keywords: ['monopoly', 'perfect competition', 'comparison', 'higher price', 'lower output', 'allocative inefficiency'], data: monopolyVsPc }),
  micro({ id: 'micro-monopoly-welfare-loss', name: 'Monopoly: welfare loss', description: 'Consumer surplus, producer surplus and the welfare loss triangle under monopoly.', ...mono, keywords: ['monopoly', 'welfare loss', 'deadweight loss', 'dwl', 'allocative inefficiency', 'consumer surplus', 'producer surplus', 'market failure'], data: monopolyWelfare }),
  // Monopolistic competition and oligopoly
  micro({ id: 'micro-demand-market-structures', name: 'Demand facing the firm in each market structure', description: 'The demand curves facing a perfectly competitive firm, a monopolist and a firm in monopolistic competition.', ...imperfect, keywords: ['market structures', 'demand', 'price taker', 'price maker', 'elasticity', 'monopolistic competition'], data: demandStructures }),
  micro({ id: 'micro-monopolistic-competition-profit', name: 'Monopolistic competition: short-run profit', description: 'A firm in monopolistic competition earning short-run abnormal profit.', ...imperfect, keywords: ['monopolistic competition', 'abnormal profit', 'supernormal profit', 'short run', 'product differentiation'], data: mcProfit }),
  micro({ id: 'micro-monopolistic-competition-normal-profit', name: 'Monopolistic competition: normal profit', description: 'A firm in monopolistic competition whose demand is tangent to AC, earning normal profit.', ...imperfect, keywords: ['monopolistic competition', 'normal profit', 'short run'], data: mcNormalSr }),
  micro({ id: 'micro-monopolistic-competition-loss', name: 'Monopolistic competition: short-run loss', description: 'A firm in monopolistic competition making a short-run loss.', ...imperfect, keywords: ['monopolistic competition', 'loss', 'short run', 'exit'], data: mcLoss }),
  micro({ id: 'micro-monopolistic-competition-long-run', name: 'Monopolistic competition: long-run equilibrium', description: 'Long-run equilibrium with demand tangent to ATC, normal profit and excess capacity.', ...imperfect, keywords: ['monopolistic competition', 'long run', 'excess capacity', 'normal profit', 'tangency', 'productive inefficiency'], data: mcLongRun }),
  micro({ id: 'micro-cartel', name: 'Price-fixing cartel', description: 'Oligopolists colluding as a cartel to restrict output where MR = MC and share abnormal profit.', ...imperfect, keywords: ['oligopoly', 'cartel', 'collusion', 'collusive oligopoly', 'price fixing', 'abnormal profit', 'opec'], data: cartel }),
];
