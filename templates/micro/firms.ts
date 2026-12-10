// Market failure III: market power (HL). Costs, revenues and profit maximisation,
// perfect competition, monopoly and natural monopoly, monopolistic competition
// and oligopoly (cartels).
import type { DiagramTemplate } from '../types';
import {
  COL, FILL, P, area, argMin, arw, clipX, diagram, dot, figure, hShift, horiz, line, lineAB, link, meet, micro, onX, sampleFn, spline, txt, vert,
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

/**
 * Perfectly competitive firm at price p: MR = MC output, AC there and the
 * profit/loss rectangle. `q` names the firm's output (default Q_n).
 */
function pcFirm(p: number, title: string, summary: string, n: string, o: { q?: string; xLabel?: string; narrow?: boolean } = {}) {
  const q = qMcEquals(p, 0);
  const qName = o.q ?? `Q_${n}`;
  const cost = ac(q);
  const regions = Math.abs(cost - p) < 0.3 ? [] : [area(
    cost < p ? 'profit' : 'loss',
    // A side panel is narrower: break the label so it fits left of AC.
    cost < p ? (o.narrow ? 'abnormal\nprofit' : 'abnormal profit') : 'loss',
    cost < p ? FILL.profit : FILL.loss,
    [P(0, cost), P(q, cost), P(q, p), P(0, p)],
  )];
  // Left of where AC crosses the rectangle, so the label stays clear of it.
  regions.forEach(r => { r.labelPoint = P(9, (cost + p) / 2); });
  const normal = regions.length === 0;
  return diagram({
    title,
    summary,
    xLabel: o.xLabel ?? OUTPUT,
    yLabel: PCR,
    curves: [...costCurves([q]), horiz('demand', `P_${n} = AR_${n}\n= MR_${n} = D_${n}`, COL.demand, p, 0, 78, { labelOffset: { x: -4, y: cost < p - 0.3 ? -28 : 30 } })],
    shadedRegions: regions,
    annotatedPoints: normal
      ? [dot(P(q, p), '', { xl: qName, yl: `P_${n} =\nAC_${n}` })]
      : [
        dot(P(q, p), cost < p ? 'a' : 'd', { xl: qName, yl: `P_${n}`, pos: cost < p ? 'top-right' : 'bottom-right' }),
        dot(P(q, cost), cost < p ? 'b' : 'c', { yl: `AC_${n}`, pos: cost < p ? 'bottom-right' : 'top-right' }),
      ],
  });
}

// ---------- Perfect competition: the market beside the firm ----------

const FIRM_OUTPUT = 'Output (q)';
const MARKET_QTY = 'Quantity (Q)';
const PE = ac(AC_MIN); // long-run price: minimum average cost

/**
 * Market (industry) demand and supply crossing at (qe, p), both with slope
 * `s`. `labels` names the curves (D = MB / S = MC for the welfare versions).
 */
function pcMarket(p: number, n: string, o: { qe?: number; s?: number; labels?: [string, string]; reach?: boolean } = {}) {
  const qe = o.qe ?? 50;
  const s = o.s ?? 0.8;
  // `reach`: the curves run to the y axis (to bound consumer and producer surplus).
  const x0 = o.reach ? 0 : qe - 38;
  const D: Line = [P(x0, p + (qe - x0) * s), P(qe + 38, p - 38 * s)];
  const S: Line = [P(x0, p - (qe - x0) * s), P(qe + 38, p + 38 * s)];
  const [dl, sl] = o.labels ?? ['D', 'S'];
  return {
    D, S,
    data: diagram({
      title: 'Market',
      summary: '',
      xLabel: MARKET_QTY,
      yLabel: 'Price (P)',
      curves: [line('demand', dl, COL.demand, D), line('supply', sl, COL.supply, S)],
      annotatedPoints: [dot(P(qe, p), '', { xl: `Q_${n}`, yl: `P_${n}` })],
    }),
  };
}

/** The short-run market and firm at price p, with the price carried across. */
function pcMarketFirm(p: number, n: string, title: string, summary: string) {
  const market = pcMarket(p, n);
  return figure({
    title,
    summary,
    panels: [
      { title: 'Market (industry)', data: market.data },
      { title: 'Firm', data: pcFirm(p, title, summary, n, { q: `q_${n}`, xLabel: FIRM_OUTPUT, narrow: true }) },
    ],
    links: [link('price', [0, P(50, p)], [1, P(0, p)])],
  });
}

// Tragakes Fig 7.6
const pcMarketAndFirm = (() => {
  const p = 55;
  return figure({
    title: 'Perfect competition: the market sets the price the firm takes',
    summary: 'Market demand and supply set the equilibrium price P_e. The perfectly competitive firm is a price taker: it can sell any quantity at P_e, so its demand curve is perfectly elastic at that price, D = P = MR = AR.',
    panels: [
      { title: 'Market (industry)', data: pcMarket(p, 'e').data },
      {
        title: 'Firm',
        data: diagram({
          title: '', summary: '', xLabel: FIRM_OUTPUT, yLabel: 'Price, revenue',
          curves: [horiz('demand', 'D = P = MR = AR', COL.demand, p, 0, 72)],
          annotatedPoints: [dot(P(0, p), '', { yl: 'P_e' })],
        }),
      },
    ],
    links: [link('price', [0, P(50, p)], [1, P(0, p)])],
  });
})();

const pcProfitMarketFirm = pcMarketFirm(60, '1',
  'Perfect competition: abnormal profit (market and firm)',
  'The market sets the price P_1. The firm takes it as given (P_1 = MR_1 = AR_1 = D_1) and produces q_1 where MR = MC; price is above average cost there, so it earns abnormal profit (shaded). In the long run this attracts new firms into the industry.');
const pcLossMarketFirm = pcMarketFirm(37, '3',
  'Perfect competition: loss (market and firm)',
  'The market price P_3 is below the firm\'s average cost at its MR = MC output q_3, so it makes a loss (shaded). It keeps producing in the short run while it covers variable costs; in the long run firms leave the industry.');

/** The firm in long-run equilibrium at P_e = minimum AC. */
function lrFirm(lineLabel: string) {
  return diagram({
    title: '', summary: '', xLabel: FIRM_OUTPUT, yLabel: PCR,
    curves: [...costCurves([], 'ATC'), horiz('demand', lineLabel, COL.demand, PE, 0, 72)],
    annotatedPoints: [dot(P(AC_MIN, PE), '', { xl: 'q_e', yl: 'P_e' })],
  });
}

// Tragakes Fig 7.9
const pcLongRunMarketFirm = figure({
  title: 'Perfect competition: long-run equilibrium (firm and industry)',
  summary: 'In the long run entry and exit leave the industry at the price P_e where each firm just covers its costs: P = MR = MC = minimum ATC at q_e, so firms earn normal profit and produce efficiently.',
  panels: [
    { title: 'Firm', data: lrFirm('D = AR = MR') },
    { title: 'Industry', data: pcMarket(PE, 'e').data },
  ],
  links: [link('price', [0, P(100, PE)], [1, P(0, PE)])],
});

// Tragakes Fig 7.10
const pcAllocativeEfficiency = (() => {
  const m = pcMarket(PE, 'e', { labels: ['D = MB', 'S = MC'], reach: true, s: 0.7 });
  const E = P(50, PE);
  m.data.shadedRegions = [
    area('cs', 'consumer\nsurplus', FILL.cs, [m.D[0], E, P(0, PE)], P(13, PE + 12)),
    area('ps', 'producer\nsurplus', FILL.ps, [P(0, PE), E, m.S[0]], P(13, PE - 12)),
  ];
  return figure({
    title: 'Perfect competition: allocative efficiency in the long run',
    summary: 'In long-run equilibrium the firm produces where P = MC (allocative efficiency) at minimum ATC (productive efficiency). In the market, P = MB = MC, so the sum of consumer and producer surplus is as large as it can be.',
    panels: [
      { title: 'Firm', data: lrFirm('P = AR = MR') },
      { title: 'Market (industry)', data: m.data },
    ],
    links: [link('price', [0, P(100, PE)], [1, P(0, PE)])],
  });
})();

/**
 * Long-run adjustment: from price p1 the market supply curve shifts (entry
 * when p1 is above minimum AC, exit when below) until price is P_e.
 */
function pcAdjustment(p1: number, s: number, q1m: number, title: string, summary: string) {
  const q2m = q1m + (p1 - PE) / s; // market output at P_e on the unchanged demand curve
  const Dm = (x: number) => p1 - s * (x - q1m);
  const S1 = (x: number) => p1 + s * (x - q1m);
  const S2 = (x: number) => PE + s * (x - q2m);
  const span = (f: (x: number) => number, lo: number, hi: number): Line => {
    // Keep each line inside 8..96 on the price axis (its label clear of the x axis).
    const xs = (y: number) => (y - f(0)) / (f(1) - f(0));
    const a = Math.max(lo, Math.min(xs(8), xs(96)));
    const b = Math.min(hi, Math.max(xs(8), xs(96)));
    return [P(a, f(a)), P(b, f(b))];
  };
  const D = span(Dm, 4, 92);
  const L1 = span(S1, 4, 92);
  const L2 = span(S2, 4, 92);
  const entry = p1 > PE;
  const yArrow = entry ? 85 : 60;
  const qf = qMcEquals(p1, 0);
  const market = diagram({
    title: '', summary: '', xLabel: MARKET_QTY, yLabel: 'Price (P)',
    curves: [line('demand', 'D', COL.demand, D), line('supply-1', 'S_1', COL.supply, L1), line('supply-2', 'S_2', COL.supply, L2)],
    annotatedPoints: [
      dot(P(q1m, p1), '', { xl: 'Q_1', yl: 'P_1' }),
      dot(P(q2m, PE), '', { xl: 'Q_2', yl: 'P_2' }),
    ],
    arrows: [hShift('shift', L1, L2, yArrow)],
  });
  const firm = diagram({
    title: '', summary: '', xLabel: FIRM_OUTPUT, yLabel: PCR,
    curves: [
      ...costCurves([qf]),
      // Short lines: their labels sit between MC and the rising end of AC.
      horiz('mr-1', 'P_1 = MR_1', COL.demand, p1, 0, entry ? 64 : 76),
      horiz('mr-2', 'P_2 = MR_2', COL.demand, PE, 0, entry ? 64 : 76, { strokeDasharray: '6,4' }),
    ],
    annotatedPoints: [
      dot(P(qf, p1), '', { xl: 'q_1', yl: 'P_1' }),
      dot(P(AC_MIN, PE), '', { xl: 'q_2', yl: 'P_2' }),
    ],
  });
  return figure({
    title,
    summary,
    panels: [{ title: 'Market (industry)', data: market }, { title: 'Firm', data: firm }],
    links: [
      link('price-1', [0, P(q1m, p1)], [1, P(0, p1)]),
      link('price-2', [0, P(q2m, PE)], [1, P(0, PE)]),
    ],
  });
}

const pcEntry = pcAdjustment(60, 1.4, 40,
  'Perfect competition: long-run adjustment through entry',
  'At P_1 firms earn abnormal profit, so new firms enter. Market supply shifts from S_1 to S_2 and the price falls to P_2, where it equals minimum average cost: each firm cuts output from q_1 to q_2 and earns normal profit.');
const pcExit = pcAdjustment(37, 0.7, 55,
  'Perfect competition: long-run adjustment through exit',
  'At P_1 firms make losses, so some leave the industry. Market supply shifts from S_1 to S_2 and the price rises to P_2, equal to minimum average cost: the remaining firms produce q_2 and earn normal profit.');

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

/** The competitive industry with the same demand and costs as the monopoly. */
function pcIndustry(surplus: boolean) {
  return diagram({
    title: '', summary: '', xLabel: OUTPUT, yLabel: PCR,
    curves: [line('demand', 'D = MB', COL.demand, MD), line('supply', 'S = MC', COL.mc, MMC)],
    shadedRegions: surplus ? [
      { ...area('cs', 'consumer\nsurplus', FILL.cs, [P(0, 90), Epc, P(0, Epc.y)]), labelPoint: P(13, 62) },
      { ...area('ps', 'producer\nsurplus', FILL.ps, [P(0, Epc.y), Epc, P(0, 10)]), labelPoint: P(13, 38) },
    ] : [],
    annotatedPoints: [dot(Epc, surplus ? '' : 'a', { xl: 'Q_pc', yl: 'P_pc', pos: 'top' })],
  });
}

// Tragakes Fig 7.16
const monopolyVsPc = figure({
  title: 'Monopoly versus perfect competition: price and output',
  summary: 'A competitive industry produces Q_pc at P_pc where D = MC (point a); a monopoly with the same costs produces Q_m where MR = MC and charges the higher price P_m (point b).',
  panels: [
    { title: 'Perfect competition (industry)', data: pcIndustry(false) },
    {
      title: 'Monopoly',
      data: diagram({
        title: '', summary: '', xLabel: OUTPUT, yLabel: PCR,
        curves: [line('demand', 'D = MB', COL.demand, MD), line('mc', 'MC', COL.mc, MMC), line('mr', 'MR_m', COL.mr, MMR)],
        annotatedPoints: [
          dot(Epc, 'a', { xl: 'Q_pc', yl: 'P_pc', pos: 'top' }),
          dot(Pm, 'b', { xl: 'Q_m', yl: 'P_m', pos: 'top-right' }),
          dot(MCm, ''),
        ],
      }),
    },
  ],
  links: [link('price', [0, Epc], [1, P(0, Epc.y)])],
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

// Tragakes Fig 7.17
const monopolyVsPcWelfare = figure({
  title: 'Welfare under perfect competition and monopoly',
  summary: 'Under perfect competition output is Q_pc where D = MC and the sum of consumer and producer surplus is as large as possible. A monopoly with the same costs restricts output to Q_m and raises the price to P_m: part of consumer surplus becomes producer surplus and the shaded triangle is lost as welfare (deadweight) loss.',
  panels: [
    { title: 'Perfect competition (industry)', data: pcIndustry(true) },
    {
      title: 'Monopoly',
      // The narrower panel has no room for labels inside the small areas:
      // point at them from clear space instead.
      data: {
        ...monopolyWelfare,
        shadedRegions: monopolyWelfare.shadedRegions.map(r => (r.id === 'cs' ? { ...r, label: '' } : r)),
        textLabels: [txt('cs-label', 30, 92, 'consumer surplus'), txt('loss-label', 68, 82, 'welfare loss')],
        arrows: [arw('to-cs', P(21, 89), P(7, 78)), arw('to-loss', P(60, 79), P(42, 54))],
      },
    },
  ],
  links: [link('price', [0, Epc], [1, P(0, Epc.y)])],
});

// ---------- Revenue curves side by side ----------

// Tragakes Fig 7.1
const revenueConstant = figure({
  title: 'Revenue curves when price is constant',
  summary: 'A price-taking firm sells every unit at the same price, so total revenue is a straight line from the origin and price, marginal revenue and average revenue are all equal: P = MR = AR.',
  panels: [
    { title: 'Total revenue', data: tePc },
    { title: 'Marginal and average revenue', data: arPc },
  ],
});

// Tragakes Figs 7.2 and 7.13
const revenueFalling = (() => {
  // TR = Q x AR with AR = 72 - 0.6Q, scaled to the panel: maximum where MR = 0.
  const qMax = 60;
  const tr = (q: number) => (q * (72 - 0.6 * q)) / 24;
  const top = diagram({
    title: '', summary: '', xLabel: OUTPUT, yLabel: 'Total revenue',
    curves: [spline('tr', 'TR', COL.total, sampleFn(tr, 0, 100, [qMax], 9))],
    annotatedPoints: [dot(P(qMax, tr(qMax)), 'maximum TR', { pos: 'top' })],
    textLabels: [txt('elastic', 28, 18, 'PED > 1'), txt('inelastic', 86, 18, 'PED < 1')],
  });
  return figure({
    title: 'Revenue curves when price falls with output',
    summary: 'When the firm must lower its price to sell more, TR rises while demand is price elastic, peaks where MR = 0 (unit elastic demand) and falls when demand is inelastic. MR falls twice as steeply as AR = D.',
    layout: 'column',
    panels: [
      { title: 'Total revenue', data: top },
      { title: 'Marginal and average revenue', data: arMrFalling },
    ],
    links: [link('output', [0, P(qMax, tr(qMax))], [1, P(qMax, 0)])],
  });
})();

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
  micro({ id: 'micro-revenue-curves-constant-price', name: 'Revenue curves: constant price (TR beside MR and AR)', description: 'Total revenue beside P = MR = AR for a price-taking firm, in two panels.', ...costs, keywords: ['total revenue', 'marginal revenue', 'average revenue', 'tr', 'mr', 'ar', 'price taker', 'perfect competition', 'revenue curves', 'two panels'], data: revenueConstant }),
  micro({ id: 'micro-revenue-curves-falling-price', name: 'Revenue curves: price maker (TR above MR and AR)', description: 'Total revenue stacked above AR and MR, with TR at its maximum where MR = 0.', ...costs, keywords: ['total revenue', 'marginal revenue', 'average revenue', 'tr', 'mr', 'ar', 'mr = 0', 'ped', 'monopoly', 'price maker', 'revenue curves', 'two panels'], data: revenueFalling }),
  // Perfect competition
  micro({ id: 'micro-pc-market-and-firm', name: 'Perfect competition: market and firm', description: 'The market sets the price; the price-taking firm faces a perfectly elastic demand curve at it.', ...pc, keywords: ['perfect competition', 'market', 'industry', 'firm', 'price taker', 'perfectly elastic demand', 'p = mr = ar', 'two panels'], data: pcMarketAndFirm }),
  micro({ id: 'micro-pc-abnormal-profit', name: 'Perfect competition: abnormal profit', description: 'A perfectly competitive firm earning short-run abnormal profit where P = MR = MC above AC.', ...pc, keywords: ['perfect competition', 'abnormal profit', 'supernormal profit', 'economic profit', 'short run', 'mr = mc', 'price taker'], data: pcProfit }),
  micro({ id: 'micro-pc-abnormal-profit-market-firm', name: 'Perfect competition: abnormal profit (market and firm)', description: 'The market price carried across to a firm earning short-run abnormal profit.', ...pc, keywords: ['perfect competition', 'abnormal profit', 'supernormal profit', 'economic profit', 'short run', 'market', 'industry', 'firm', 'two panels'], data: pcProfitMarketFirm }),
  micro({ id: 'micro-pc-normal-profit', name: 'Perfect competition: normal profit (long run)', description: 'Long-run equilibrium of a perfectly competitive firm at minimum AC, with allocative and productive efficiency.', ...pc, keywords: ['perfect competition', 'normal profit', 'long run equilibrium', 'allocative efficiency', 'productive efficiency', 'p = mc'], data: pcNormal }),
  micro({ id: 'micro-pc-long-run-equilibrium', name: 'Perfect competition: long-run equilibrium (firm and industry)', description: 'The firm at minimum ATC earning normal profit beside the industry setting P_e.', ...pc, keywords: ['perfect competition', 'long run equilibrium', 'normal profit', 'firm', 'industry', 'minimum atc', 'two panels'], data: pcLongRunMarketFirm }),
  micro({ id: 'micro-pc-allocative-efficiency', name: 'Perfect competition: allocative efficiency (firm and market)', description: 'Long-run equilibrium with P = MC in the firm and maximum consumer plus producer surplus in the market.', ...pc, keywords: ['perfect competition', 'allocative efficiency', 'productive efficiency', 'p = mc', 'consumer surplus', 'producer surplus', 'long run', 'two panels'], data: pcAllocativeEfficiency }),
  micro({ id: 'micro-pc-loss', name: 'Perfect competition: loss', description: 'A perfectly competitive firm making a short-run loss with price below AC.', ...pc, keywords: ['perfect competition', 'loss', 'economic loss', 'short run', 'mr = mc', 'shutdown'], data: pcLoss }),
  micro({ id: 'micro-pc-loss-market-firm', name: 'Perfect competition: loss (market and firm)', description: 'The market price carried across to a firm making a short-run loss.', ...pc, keywords: ['perfect competition', 'loss', 'economic loss', 'short run', 'market', 'industry', 'firm', 'two panels'], data: pcLossMarketFirm }),
  micro({ id: 'micro-pc-long-run-entry', name: 'Perfect competition: long-run adjustment (entry)', description: 'Abnormal profit attracts entry: market supply shifts right until price falls to minimum AC.', ...pc, keywords: ['perfect competition', 'long run', 'entry', 'new firms', 'abnormal profit', 'supply shift', 'normal profit', 'two panels'], data: pcEntry }),
  micro({ id: 'micro-pc-long-run-exit', name: 'Perfect competition: long-run adjustment (exit)', description: 'Losses drive firms out: market supply shifts left until price rises to minimum AC.', ...pc, keywords: ['perfect competition', 'long run', 'exit', 'losses', 'supply shift', 'normal profit', 'two panels'], data: pcExit }),
  // Monopoly
  micro({ id: 'micro-economies-of-scale-barrier', name: 'Economies of scale as a barrier to entry', description: 'A large firm on a low SRAC versus a small entrant on a high SRAC along a falling LRAC.', ...mono, keywords: ['barrier to entry', 'economies of scale', 'lrac', 'srac', 'monopoly'], data: scaleBarrier }),
  micro({ id: 'micro-monopoly-abnormal-profit', name: 'Monopoly: abnormal profit', description: 'A monopolist producing where MR = MC, pricing from demand and earning abnormal profit.', ...mono, keywords: ['monopoly', 'abnormal profit', 'supernormal profit', 'mr = mc', 'price maker', 'barriers to entry'], data: monopolyProfit }),
  micro({ id: 'micro-monopoly-normal-profit', name: 'Monopoly: normal profit', description: 'A monopolist whose demand is tangent to AC, earning normal profit.', ...mono, keywords: ['monopoly', 'normal profit', 'mr = mc', 'price maker'], data: monopolyNormal }),
  micro({ id: 'micro-monopoly-loss', name: 'Monopoly: loss', description: 'A monopolist minimising a loss where MR = MC with AC above price.', ...mono, keywords: ['monopoly', 'loss', 'loss minimisation', 'mr = mc'], data: monopolyLoss }),
  micro({ id: 'micro-natural-monopoly', name: 'Natural monopoly', description: 'A falling LRAC meeting market demand, so one firm can supply the market more cheaply than several.', ...mono, keywords: ['natural monopoly', 'economies of scale', 'lrac', 'utilities', 'monopoly'], data: naturalMonopoly }),
  micro({ id: 'micro-monopoly-vs-perfect-competition', name: 'Monopoly versus perfect competition', description: 'Higher price and lower output under monopoly than under perfect competition with the same costs.', ...mono, keywords: ['monopoly', 'perfect competition', 'comparison', 'higher price', 'lower output', 'allocative inefficiency', 'two panels'], data: monopolyVsPc }),
  micro({ id: 'micro-monopoly-welfare-loss', name: 'Monopoly: welfare loss', description: 'Consumer surplus, producer surplus and the welfare loss triangle under monopoly.', ...mono, keywords: ['monopoly', 'welfare loss', 'deadweight loss', 'dwl', 'allocative inefficiency', 'consumer surplus', 'producer surplus', 'market failure'], data: monopolyWelfare }),
  micro({ id: 'micro-monopoly-vs-pc-welfare', name: 'Welfare: perfect competition versus monopoly', description: 'Consumer and producer surplus under perfect competition beside the monopoly welfare loss.', ...mono, keywords: ['monopoly', 'perfect competition', 'comparison', 'welfare loss', 'deadweight loss', 'consumer surplus', 'producer surplus', 'two panels'], data: monopolyVsPcWelfare }),
  // Monopolistic competition and oligopoly
  micro({ id: 'micro-demand-market-structures', name: 'Demand facing the firm in each market structure', description: 'The demand curves facing a perfectly competitive firm, a monopolist and a firm in monopolistic competition.', ...imperfect, keywords: ['market structures', 'demand', 'price taker', 'price maker', 'elasticity', 'monopolistic competition'], data: demandStructures }),
  micro({ id: 'micro-monopolistic-competition-profit', name: 'Monopolistic competition: short-run profit', description: 'A firm in monopolistic competition earning short-run abnormal profit.', ...imperfect, keywords: ['monopolistic competition', 'abnormal profit', 'supernormal profit', 'short run', 'product differentiation'], data: mcProfit }),
  micro({ id: 'micro-monopolistic-competition-normal-profit', name: 'Monopolistic competition: normal profit', description: 'A firm in monopolistic competition whose demand is tangent to AC, earning normal profit.', ...imperfect, keywords: ['monopolistic competition', 'normal profit', 'short run'], data: mcNormalSr }),
  micro({ id: 'micro-monopolistic-competition-loss', name: 'Monopolistic competition: short-run loss', description: 'A firm in monopolistic competition making a short-run loss.', ...imperfect, keywords: ['monopolistic competition', 'loss', 'short run', 'exit'], data: mcLoss }),
  micro({ id: 'micro-monopolistic-competition-long-run', name: 'Monopolistic competition: long-run equilibrium', description: 'Long-run equilibrium with demand tangent to ATC, normal profit and excess capacity.', ...imperfect, keywords: ['monopolistic competition', 'long run', 'excess capacity', 'normal profit', 'tangency', 'productive inefficiency'], data: mcLongRun }),
  micro({ id: 'micro-cartel', name: 'Price-fixing cartel', description: 'Oligopolists colluding as a cartel to restrict output where MR = MC and share abnormal profit.', ...imperfect, keywords: ['oligopoly', 'cartel', 'collusion', 'collusive oligopoly', 'price fixing', 'abnormal profit', 'opec'], data: cartel }),
];
