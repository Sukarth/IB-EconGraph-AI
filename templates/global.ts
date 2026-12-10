/**
 * Ready-made diagrams for the introduction (production possibilities), the
 * global economy (trade, protection, exchange rates, balance of payments) and
 * economic development.
 *
 * Geometry is computed, not eyeballed: straight curves are defined by their
 * end points and every equilibrium, drop line and shaded corner is derived
 * from them with the helpers below, so points sit exactly on their curves.
 * PPCs are smooth splines through points of a quarter ellipse; their labelled
 * points are spline knots, so they lie exactly on the curve too.
 */
import type { AnnotationPoint, Arrow, Curve, DiagramData, Point, ShadedRegion, TextLabel } from '../types';
import type { DiagramTemplate } from './types';

// ---------------------------------------------------------------------------
// Palette (Tailwind 500s)
// ---------------------------------------------------------------------------
const RED = '#ef4444';      // demand
const BLUE = '#3b82f6';     // supply
const GREEN = '#10b981';    // world price
const AMBER = '#f59e0b';    // price + tariff / subsidy
const VIOLET = '#8b5cf6';   // PPCs
const TEAL = '#14b8a6';     // a second PPC (another country)
const SLATE = '#64748b';    // notes and reference lines
const GUIDE = '#9ca3af';    // a single dotted guide line (the same grey as point drop lines)

const FILL_REVENUE = 'rgba(245, 158, 11, 0.28)';
const FILL_LOSS = 'rgba(239, 68, 68, 0.25)';

// Flowcharts (circular flow, poverty cycle, foreign aid)
const FLOW = '#0e8a94';                       // flow arrows
const BOX_FILL = 'rgba(20, 150, 160, 0.18)';  // boxes
const BOX_EDGE = '#0b6b73';                   // box outlines
const INK = '#1f2937';                        // box text

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
const r2 = (n: number) => Math.round(n * 100) / 100;
const P = (x: number, y: number): Point => ({ x: r2(x), y: r2(y) });

/** y on the straight line through a and b, at x. */
const yAt = (a: Point, b: Point, x: number) => a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
/** x on the straight line through a and b, at y. */
const xAt = (a: Point, b: Point, y: number) => a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
/** Intersection of line a1-a2 with line b1-b2. */
function cross(a1: Point, a2: Point, b1: Point, b2: Point): Point {
  const d = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
  const ca = a1.x * a2.y - a1.y * a2.x;
  const cb = b1.x * b2.y - b1.y * b2.x;
  return P((ca * (b1.x - b2.x) - (a1.x - a2.x) * cb) / d, (ca * (b1.y - b2.y) - (a1.y - a2.y) * cb) / d);
}
/** The point a fraction t of the way from a to b. */
const lerp = (a: Point, b: Point, t: number) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
/** Point of the quarter ellipse with semi-axes a (x) and b (y) at angle deg (90 = y intercept, 0 = x intercept). */
const ell = (a: number, b: number, deg: number) => P(a * Math.cos((deg * Math.PI) / 180), b * Math.sin((deg * Math.PI) / 180));

// ---------------------------------------------------------------------------
// Element builders
// ---------------------------------------------------------------------------
type CurveOpts = Partial<Omit<Curve, 'id' | 'label' | 'color' | 'points' | 'type'>>;

const line = (id: string, label: string, color: string, a: Point, b: Point, o: CurveOpts = {}): Curve =>
  ({ id, label, color, type: 'linear', width: 2, points: [P(a.x, a.y), P(b.x, b.y)], ...o });

const hline = (id: string, label: string, color: string, y: number, x0: number, x1: number, o: CurveOpts = {}): Curve =>
  ({ id, label, color, type: 'horizontal', width: 2, points: [P(x0, y), P(x1, y)], ...o });

const vline = (id: string, label: string, color: string, x: number, y0: number, y1: number, o: CurveOpts = {}): Curve =>
  ({ id, label, color, type: 'vertical', width: 2, points: [P(x, y0), P(x, y1)], ...o });

const spline = (id: string, label: string, color: string, points: Point[], o: CurveOpts = {}): Curve =>
  ({ id, label, color, type: 'spline', width: 2, points, ...o });

/** Knot angles used for every PPC; labelled points use these angles so they are knots too. */
const PPC_ANGLES = [90, 75, 60, 45, 30, 15, 0];
/** A bowed-out PPC: a smooth curve through points of a quarter ellipse. */
const ppc = (id: string, label: string, a: number, b: number, color = VIOLET, angles = PPC_ANGLES, o: CurveOpts = {}): Curve =>
  spline(id, label, color, [...new Set([90, ...angles, 0])].sort((p, q) => q - p).map(d => ell(a, b, d)), o);

type PointOpts = Partial<Omit<AnnotationPoint, 'x' | 'y' | 'label'>>;
/** A labelled point, no drop lines. */
const dot = (p: Point, label: string, labelPosition: AnnotationPoint['labelPosition'] = 'top-right', o: PointOpts = {}): AnnotationPoint =>
  ({ x: p.x, y: p.y, label, labelPosition, showDottedLines: false, ...o });
/** A point with dotted drop lines to both axes and optional axis labels. */
const drop = (p: Point, xLabel?: string, yLabel?: string, label = '', o: PointOpts = {}): AnnotationPoint =>
  ({ x: p.x, y: p.y, label, labelPosition: 'top-right', showDottedLines: true, ...(xLabel ? { xLabel } : {}), ...(yLabel ? { yLabel } : {}), ...o });

const region = (id: string, label: string, color: string, points: Point[]): ShadedRegion => ({ id, label, color, points });
const rect = (id: string, label: string, color: string, x0: number, y0: number, x1: number, y1: number): ShadedRegion =>
  region(id, label, color, [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)]);

const text = (id: string, x: number, y: number, t: string, o: Partial<Omit<TextLabel, 'id' | 'x' | 'y' | 'text'>> = {}): TextLabel =>
  ({ id, x: r2(x), y: r2(y), text: t, ...o });

type ArrowOpts = Partial<Omit<Arrow, 'id' | 'from' | 'to'>>;
const arrow = (id: string, from: Point, to: Point, o: ArrowOpts = {}): Arrow => ({ id, from: P(from.x, from.y), to: P(to.x, to.y), ...o });
/** An arrow covering the middle part of the segment a-b (so it starts and ends clear of both curves). */
const shift = (id: string, a: Point, b: Point, inset = 0.2, o: ArrowOpts = {}): Arrow => arrow(id, lerp(a, b, inset), lerp(a, b, 1 - inset), o);
/** A double-headed measuring arrow (the tariff, the quota). */
const span = (id: string, from: Point, to: Point, label?: string, o: ArrowOpts = {}): Arrow =>
  arrow(id, from, to, { heads: 'both', ...(label ? { label } : {}), ...o });
/**
 * A curly brace spanning from-to (imports, exports, excess supply). For a
 * left-to-right span 'up' points the brace and its label upward, 'down' below.
 */
const brace = (id: string, from: Point, to: Point, label: string, side: 'up' | 'down'): Arrow =>
  arrow(id, from, to, { style: 'brace', label, labelSide: side === 'up' ? 'left' : 'right' });
/** A bare value on the y axis (no dot, no drop line), e.g. a PPC intercept. */
const yTick = (y: number, label: string): AnnotationPoint =>
  ({ x: 0, y: r2(y), label: '', showDottedLines: false, dropLines: 'none', hideDot: true, yLabel: label });
/** A bare value on the x axis (no dot, no drop line). */
const xTick = (x: number, label: string): AnnotationPoint =>
  ({ x: r2(x), y: 0, label: '', showDottedLines: false, dropLines: 'none', hideDot: true, xLabel: label });

interface DiagramSpec {
  title: string;
  summary: string;
  x: string;
  y: string;
  xRange?: [number, number];
  yRange?: [number, number];
  curves: Curve[];
  points?: AnnotationPoint[];
  regions?: ShadedRegion[];
  labels?: TextLabel[];
  arrows?: Arrow[];
  /** false for flowcharts: no axes, axis titles or axis labels. */
  showAxes?: boolean;
}

const diagram = (s: DiagramSpec): DiagramData => ({
  title: s.title,
  summary: s.summary,
  caption: `Figure 1: ${s.title}`,
  xAxis: { label: s.x, min: s.xRange?.[0] ?? 0, max: s.xRange?.[1] ?? 100 },
  yAxis: { label: s.y, min: s.yRange?.[0] ?? 0, max: s.yRange?.[1] ?? 100 },
  curves: s.curves,
  annotatedPoints: s.points ?? [],
  shadedRegions: s.regions ?? [],
  textLabels: s.labels ?? [],
  arrows: s.arrows ?? [],
  ...(s.showAxes === false ? { showAxes: false } : {}),
});

// ---------------------------------------------------------------------------
// Flowchart builders. Flowcharts use a 68 x 43 data grid, so one data unit is
// 10 canvas pixels on the 800 x 550 editor canvas (680 x 430 plot area).
// ---------------------------------------------------------------------------
const FLOW_X: [number, number] = [0, 68];
const FLOW_Y: [number, number] = [0, 43];

/** A closed outline (box or diamond edge) drawn as a kinked linear curve. */
const outline = (id: string, pts: Point[]): Curve =>
  ({ id, label: '', color: BOX_EDGE, type: 'linear', width: 1.5, points: [...pts, pts[0]].map(p => P(p.x, p.y)) });

/** A shaded box with an outline, centred on (cx, cy), w wide and h high. */
function box(id: string, cx: number, cy: number, w: number, h: number): { region: ShadedRegion; edge: Curve } {
  const pts = [P(cx - w / 2, cy - h / 2), P(cx + w / 2, cy - h / 2), P(cx + w / 2, cy + h / 2), P(cx - w / 2, cy + h / 2)];
  return { region: region(id, '', BOX_FILL, pts), edge: outline(`${id}-edge`, pts) };
}

/** A shaded diamond (a market) centred on (cx, cy). */
function diamond(id: string, cx: number, cy: number, w: number, h: number): { region: ShadedRegion; edge: Curve } {
  const pts = [P(cx - w / 2, cy), P(cx, cy + h / 2), P(cx + w / 2, cy), P(cx, cy - h / 2)];
  return { region: region(id, '', BOX_FILL, pts), edge: outline(`${id}-edge`, pts) };
}

/** Text inside a flowchart box. */
const boxText = (id: string, x: number, y: number, t: string, o: Partial<Omit<TextLabel, 'id' | 'x' | 'y' | 'text'>> = {}): TextLabel =>
  text(id, x, y, t, { fontSize: 15, color: INK, ...o });

/** A thick teal flow arrow, optionally curved and labelled. */
const flow = (id: string, from: Point, to: Point, o: ArrowOpts = {}): Arrow => arrow(id, from, to, { color: FLOW, width: 3, ...o });

// ===========================================================================
// Introduction: production possibilities
// ===========================================================================

// Tragakes Fig 1.1
const ppcBasic: DiagramTemplate = (() => {
  const a = 70, b = 80;
  return {
    id: 'intro-ppc',
    name: 'Production possibilities curve',
    description: 'A bowed-out PPC with attainable points on the curve, an inefficient point inside it and an unattainable point outside it.',
    unit: 'intro',
    topic: 'Production possibilities',
    keywords: ['ppc', 'ppf', 'production possibilities frontier', 'scarcity', 'choice', 'opportunity cost', 'efficiency', 'unemployment', 'attainable', 'unattainable'],
    data: diagram({
      title: 'Production possibilities curve',
      summary: 'Points A to E on the PPC use all resources efficiently. F, inside the curve, means unemployed or inefficiently used resources. G, outside the curve, is unattainable with current resources and technology.',
      x: 'Good X', y: 'Good Y',
      curves: [ppc('ppc', 'PPC', a, b)],
      points: [
        dot(ell(a, b, 90), 'A', 'top-right'),
        dot(ell(a, b, 60), 'B', 'top-right'),
        dot(ell(a, b, 45), 'C', 'top-right'),
        dot(ell(a, b, 30), 'D', 'right'),
        dot(ell(a, b, 0), 'E', 'top-left'),
        dot(P(25, 30), 'F', 'top-right'),
        dot(P(72, 66), 'G', 'top-right'),
      ],
    }),
  };
})();

// Tragakes Fig 1.2a
const ppcIncreasingCost: DiagramTemplate = (() => {
  const a = 80, b = 75;
  const yOf = (x: number) => b * Math.sqrt(1 - (x / a) ** 2);
  const knots = [0, 10, 20, 30, 40, 50, 60, 70, 76, 80].map(x => P(x, yOf(x)));
  return {
    id: 'intro-ppc-increasing-opportunity-cost',
    name: 'PPC with increasing opportunity costs',
    description: 'A bowed-out PPC where each equal increase in good X costs more and more of good Y.',
    unit: 'intro',
    topic: 'Production possibilities',
    keywords: ['ppc', 'increasing opportunity cost', 'concave', 'bowed out', 'specialised resources', 'law of increasing costs'],
    data: diagram({
      title: 'PPC with increasing opportunity costs',
      summary: 'Equal increases in good X require giving up ever larger amounts of good Y, because resources are not equally suited to producing both goods. This gives the PPC its bowed-out shape.',
      x: 'Good X', y: 'Good Y',
      curves: [spline('ppc', 'PPC', VIOLET, knots)],
      points: [10, 20, 30, 40, 50, 60, 70].map(x => drop(P(x, yOf(x)))),
    }),
  };
})();

// Tragakes Fig 1.2b
const ppcConstantCost: DiagramTemplate = {
  id: 'intro-ppc-constant-opportunity-cost',
  name: 'PPC with constant opportunity costs',
  description: 'A straight-line PPC where each extra unit of good X always costs the same amount of good Y.',
  unit: 'intro',
  topic: 'Production possibilities',
  keywords: ['ppc', 'constant opportunity cost', 'straight line', 'linear ppc', 'perfect substitutes'],
  data: diagram({
    title: 'PPC with constant opportunity costs',
    summary: 'A straight-line PPC: each equal increase in good X costs the same amount of good Y, because resources are equally suited to producing both goods.',
    x: 'Good X', y: 'Good Y',
    curves: [line('ppc', 'PPC', VIOLET, P(0, 80), P(80, 0))],
    points: [10, 20, 30, 40, 50, 60, 70].map(x => drop(P(x, 80 - x))),
  }),
};

// Tragakes Fig 1.3a
const ppcActualGrowth: DiagramTemplate = (() => {
  const a = 75, b = 80;
  const A = P(30, 35), B = ell(a, b, 45);
  return {
    id: 'intro-ppc-actual-growth',
    name: 'Actual growth: moving to the PPC',
    description: 'A movement from a point inside the PPC to a point on it, as unemployment and inefficiency fall.',
    unit: 'intro',
    topic: 'Production possibilities',
    keywords: ['ppc', 'actual growth', 'economic growth', 'unemployment', 'inefficiency', 'full employment', 'movement'],
    data: diagram({
      title: 'Actual growth: from inside to the PPC',
      summary: 'Moving from A, inside the PPC, to B on it increases actual output by reducing unemployment and inefficiency in production. Production possibilities themselves do not change.',
      x: 'Good X', y: 'Good Y',
      curves: [ppc('ppc', 'PPC', a, b)],
      points: [dot(A, 'A', 'bottom-right'), dot(B, 'B', 'top-right')],
      arrows: [shift('a1', A, B, 0.1)],
    }),
  };
})();

// Tragakes Fig 1.3b
const ppcOutward: DiagramTemplate = (() => {
  const [a1, b1, a2, b2, a3, b3] = [48, 52, 66, 70, 84, 88];
  const A = ell(a1, b1, 45), B = ell(a2, b2, 45), C = ell(a3, b3, 45);
  return {
    id: 'intro-ppc-outward-shift',
    name: 'Economic growth: PPC shifts outward',
    description: 'The PPC shifts outward as the quantity or quality of resources increases.',
    unit: 'intro',
    topic: 'Production possibilities',
    keywords: ['ppc', 'economic growth', 'potential growth', 'outward shift', 'technology', 'more resources', 'investment', 'human capital'],
    data: diagram({
      title: 'Economic growth: outward shift of the PPC',
      summary: 'Increases in the quantity of resources or improvements in their quality (or better technology) shift the PPC outward from PPC_1 to PPC_2 and PPC_3, so the economy can produce at B and then C instead of A.',
      x: 'Good X', y: 'Good Y',
      curves: [ppc('ppc1', 'PPC_1', a1, b1), ppc('ppc2', 'PPC_2', a2, b2), ppc('ppc3', 'PPC_3', a3, b3)],
      points: [dot(A, 'A', 'bottom-right'), dot(B, 'B', 'bottom-right'), dot(C, 'C', 'top-right')],
      arrows: [
        shift('a1', A, B, 0.15),
        shift('a2', B, C, 0.15),
        shift('a3', ell(a1, b1, 72), ell(a2, b2, 72), 0.2),
        shift('a4', ell(a2, b2, 72), ell(a3, b3, 72), 0.2),
      ],
    }),
  };
})();

// Tragakes Fig 1.3c
const ppcInward: DiagramTemplate = (() => {
  const [a1, b1, a2, b2] = [78, 82, 55, 60];
  return {
    id: 'intro-ppc-inward-shift',
    name: 'Decrease in production possibilities',
    description: 'The PPC shifts inward after a loss of resources, such as a natural disaster or war.',
    unit: 'intro',
    topic: 'Production possibilities',
    keywords: ['ppc', 'inward shift', 'decrease', 'natural disaster', 'war', 'loss of resources', 'negative growth'],
    data: diagram({
      title: 'Decrease in production possibilities',
      summary: 'A fall in the quantity or quality of resources, for example after a natural disaster or war, shifts the PPC inward from PPC_1 to PPC_2.',
      x: 'Good X', y: 'Good Y',
      curves: [ppc('ppc1', 'PPC_1', a1, b1), ppc('ppc2', 'PPC_2', a2, b2)],
      arrows: [
        shift('a1', ell(a1, b1, 78), ell(a2, b2, 78), 0.2),
        shift('a2', ell(a1, b1, 45), ell(a2, b2, 45), 0.2),
        shift('a3', ell(a1, b1, 12), ell(a2, b2, 12), 0.2),
      ],
    }),
  };
})();

// Tragakes Fig 1.3d
const ppcNonParallel: DiagramTemplate = (() => {
  const [a1, b1, a2, b2] = [50, 55, 90, 78];
  return {
    id: 'intro-ppc-non-parallel-shift',
    name: 'Non-parallel shift of the PPC',
    description: 'The PPC shifts outward more along one axis, after growth that favours one good.',
    unit: 'intro',
    topic: 'Production possibilities',
    keywords: ['ppc', 'non-parallel shift', 'technology', 'one good', 'pivot', 'economic growth', 'outward shift'],
    data: diagram({
      title: 'Non-parallel shift of the PPC',
      summary: 'An improvement that mainly helps the production of good X (for example a new technology in that industry) shifts the PPC outward further along the X axis than along the Y axis.',
      x: 'Good X', y: 'Good Y',
      curves: [ppc('ppc1', 'PPC_1', a1, b1), ppc('ppc2', 'PPC_2', a2, b2)],
      arrows: [
        shift('a1', ell(a1, b1, 70), ell(a2, b2, 70), 0.2),
        shift('a2', ell(a1, b1, 45), ell(a2, b2, 45), 0.2),
        shift('a3', ell(a1, b1, 20), ell(a2, b2, 20), 0.2),
      ],
    }),
  };
})();

// ===========================================================================
// Introduction: the circular flow of income (flowcharts, no axes)
// ===========================================================================

// Tragakes Fig 1.4 (the same model as Figs 6.8 and 8.1)
const circularFlow: DiagramTemplate = (() => {
  const hh = box('households', 7.5, 21.5, 14, 8), firms = box('firms', 60.5, 21.5, 14, 8);
  const res = diamond('resource-markets', 34, 37, 18, 9), prod = diamond('product-markets', 34, 6, 18, 9);
  const real = 'land, labour,\ncapital,\nentrepreneurship';
  const goods = 'goods and\nservices';
  const outer = { bend: 0.3 };
  const inner = { bend: -0.12, labelSide: 'left' as const };
  return {
    id: 'intro-circular-flow',
    name: 'Circular flow of income',
    description: 'Households and firms linked by resource markets and product markets, with real flows on the outside and money flows on the inside.',
    unit: 'intro',
    topic: 'Circular flow of income',
    keywords: ['circular flow', 'circular flow of income', 'households', 'firms', 'factors of production', 'resource markets', 'factor markets', 'product markets', 'real flows', 'money flows', 'factor incomes', 'expenditure', 'revenue', 'closed economy', 'land', 'labour', 'capital', 'entrepreneurship'],
    data: diagram({
      title: 'Circular flow of income (closed economy, no government)',
      summary: 'Households sell the factors of production (land, labour, capital, entrepreneurship) to firms in resource markets and receive incomes (rent, wages, interest, profit), which are the firms\' costs of production. Firms sell goods and services to households in product markets; household expenditure becomes the firms\' revenues. Real flows run around the outside, money flows around the inside, in the opposite direction.',
      x: '', y: '', xRange: FLOW_X, yRange: FLOW_Y, showAxes: false,
      curves: [hh.edge, firms.edge, res.edge, prod.edge],
      regions: [hh.region, firms.region, res.region, prod.region],
      labels: [
        boxText('households', 7.5, 21.5, 'Households\n(consumers)'),
        boxText('firms', 60.5, 21.5, 'Firms\n(businesses)'),
        boxText('resource-markets', 34, 37, 'Resource\nmarkets'),
        boxText('product-markets', 34, 6, 'Product\nmarkets'),
        text('legend', 34, 21.5, 'outer arrows: real flows\ninner arrows: money flows', { fontSize: 13, color: SLATE }),
      ],
      arrows: [
        // Real flows (outside)
        flow('factors-to-market', P(4.5, 25.7), P(24, 37.2), { ...outer, label: real }),
        flow('factors-to-firms', P(44, 37.2), P(63.5, 25.7), { ...outer, label: real }),
        flow('goods-to-market', P(63.5, 17.3), P(44, 5.8), { ...outer, label: goods }),
        flow('goods-to-households', P(24, 5.8), P(4.5, 17.3), { ...outer, label: goods }),
        // Money flows (inside)
        flow('income', P(29.2, 34), P(13, 25.7), { ...inner, label: 'household income\n(rent, wages,\ninterest, profit)' }),
        flow('costs', P(55, 25.7), P(38.8, 34), { ...inner, label: 'costs of\nproduction' }),
        flow('expenditure', P(13, 17.3), P(29.2, 9), { ...inner, label: 'household\nexpenditure' }),
        flow('revenues', P(38.8, 9), P(55, 17.3), { ...inner, label: 'revenues' }),
      ],
    }),
  };
})();

// Tragakes Fig 1.6 (the same model as Fig 8.2)
const circularFlowLeakages: DiagramTemplate = (() => {
  const hh = box('households', 7.25, 23.25, 13.5, 37.5), firms = box('firms', 60.75, 23.25, 13.5, 37.5);
  const sectors = [
    { id: 'financial-markets', name: 'Financial\nmarkets', y: 26, leak: 'saving', inject: 'investment' },
    { id: 'government', name: 'Government', y: 17, leak: 'taxes', inject: 'government\nspending' },
    { id: 'other-countries', name: 'Other\ncountries', y: 8, leak: 'spending on\nimports', inject: 'spending on\nexports' },
  ];
  const boxes = sectors.map(s => box(s.id, 34, s.y, 17, 5.4));
  return {
    id: 'intro-circular-flow-leakages-injections',
    name: 'Circular flow with leakages and injections',
    description: 'The circular flow of income with saving, taxes and imports leaking out and investment, government spending and exports injected back in.',
    unit: 'intro',
    topic: 'Circular flow of income',
    keywords: ['circular flow', 'circular flow of income', 'leakages', 'withdrawals', 'injections', 'saving', 'taxes', 'imports', 'investment', 'government spending', 'exports', 'financial markets', 'government', 'other countries', 'open economy', 'factor incomes', 'consumer expenditure'],
    data: diagram({
      title: 'Circular flow of income with leakages and injections',
      summary: 'Firms pay factor incomes to households, and households spend on goods and services. Part of income leaks out of the flow as saving (to financial markets), taxes (to the government) and spending on imports (to other countries). Investment, government spending and spending on exports are injected back in. The flow grows when injections exceed leakages and shrinks when leakages exceed injections.',
      x: '', y: '', xRange: FLOW_X, yRange: FLOW_Y, showAxes: false,
      curves: [hh.edge, firms.edge, ...boxes.map(b => b.edge)],
      regions: [hh.region, firms.region, ...boxes.map(b => b.region)],
      labels: [
        boxText('households', 7.25, 23.25, 'Households\n(consumers)'),
        boxText('firms', 60.75, 23.25, 'Firms\n(businesses)'),
        ...sectors.map(s => boxText(s.id, 34, s.y, s.name)),
        text('leakages', 19.75, 1.5, 'leakages (withdrawals)', { fontSize: 13, color: SLATE }),
        text('injections', 48.25, 1.5, 'injections', { fontSize: 13, color: SLATE }),
      ],
      arrows: [
        flow('factor-incomes', P(53.7, 39), P(14.3, 39), { label: 'factor incomes (wages, rent, interest, profit)' }),
        flow('consumer-expenditure', P(14.3, 34), P(53.7, 34), { label: 'consumer expenditure on goods and services' }),
        ...sectors.map(s => flow(`leak-${s.id}`, P(14.3, s.y), P(25.2, s.y), { label: s.leak })),
        ...sectors.map(s => flow(`inject-${s.id}`, P(42.8, s.y), P(53.7, s.y), { label: s.inject })),
      ],
    }),
  };
})();

// Tragakes Fig 1.5
const leakagesInjectionsPipe: DiagramTemplate = (() => {
  // A horizontal pipe (the flow of income) with a leakage pipe curving up
  // and away and an injection pipe curving in from below. The curved pipes
  // are rings around a centre, rIn to rOut wide.
  const [top, bottom, rIn, rOut] = [24.5, 17.5, 13, 19];
  const leakC = P(52, top), injC = P(16, bottom);
  const at = (c: Point, r: number, deg: number) => P(c.x + r * Math.cos((deg * Math.PI) / 180), c.y + r * Math.sin((deg * Math.PI) / 180));
  const arc = (c: Point, r: number, from: number, to: number) => {
    const n = Math.max(1, Math.round(Math.abs(to - from) / 5));
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = ((from + ((to - from) * i) / n) * Math.PI) / 180;
      return P(c.x + r * Math.cos(t), c.y + r * Math.sin(t));
    });
  };
  const ring = (c: Point, from: number, to: number) => [...arc(c, rOut, from, to), ...arc(c, rIn, to, from)];
  const edge = (id: string, pts: Point[]): Curve => ({ id, label: '', color: BOX_EDGE, type: 'spline', width: 1.5, points: pts });
  const straight = (id: string, a: Point, b: Point): Curve => ({ id, label: '', color: BOX_EDGE, type: 'linear', width: 1.5, points: [a, b] });
  const leakL = leakC.x - rOut, leakR = leakC.x - rIn, injL = injC.x + rIn, injR = injC.x + rOut;
  return {
    id: 'intro-leakages-injections',
    name: 'Leakages and injections (water flow)',
    description: 'The flow of income pictured as water in a pipe: leakages drain water out of the flow and injections add water to it.',
    unit: 'intro',
    topic: 'Circular flow of income',
    keywords: ['leakages', 'withdrawals', 'injections', 'circular flow', 'water flow', 'pipe', 'saving', 'taxes', 'imports', 'investment', 'government spending', 'exports'],
    data: diagram({
      title: 'Leakages and injections',
      summary: 'Think of the flow of income as water flowing through a pipe. Leakages (saving, taxes, spending on imports) take water out of the flow and make it smaller; injections (investment, government spending, spending on exports) add water and make it larger. The flow stays the same size only when leakages equal injections.',
      x: '', y: '', xRange: FLOW_X, yRange: FLOW_Y, showAxes: false,
      curves: [
        straight('top-left', P(0, top), P(leakL, top)), straight('top-right', P(leakR, top), P(68, top)),
        straight('bottom-left', P(0, bottom), P(injL, bottom)), straight('bottom-right', P(injR, bottom), P(68, bottom)),
        edge('leak-outer', arc(leakC, rOut, 180, 120)), edge('leak-inner', arc(leakC, rIn, 180, 120)),
        edge('inject-outer', arc(injC, rOut, -60, 0)), edge('inject-inner', arc(injC, rIn, -60, 0)),
      ],
      regions: [
        region('pipe', '', BOX_FILL, [P(0, bottom), P(68, bottom), P(68, top), P(0, top)]),
        region('leak-pipe', '', BOX_FILL, ring(leakC, 180, 120)),
        region('inject-pipe', '', BOX_FILL, ring(injC, -60, 0)),
      ],
      labels: [
        boxText('water', 34, 21, 'water flow'),
        text('leakages', 26, 37, 'leakages', { fontSize: 15, color: FLOW, fontWeight: 'bold' }),
        text('leakages-list', 26, 33.5, '(saving, taxes,\nimports)', { fontSize: 13, color: SLATE }),
        text('injections', 42, 9, 'injections', { fontSize: 15, color: FLOW, fontWeight: 'bold' }),
        text('injections-list', 44, 5.5, '(investment, government\nspending, exports)', { fontSize: 13, color: SLATE }),
      ],
      arrows: [
        flow('in', P(2, 21), P(27, 21), { width: 2 }),
        flow('out', P(41, 21), P(66, 21), { width: 2 }),
        // Along the middle of each curved pipe (radius 16): a 47 degree arc has a sagitta of 0.104 of its chord.
        flow('leak', at(leakC, 16, 172), at(leakC, 16, 125), { width: 2, bend: 0.104 }),
        flow('inject', at(injC, 16, -55), at(injC, 16, -8), { width: 2, bend: -0.104 }),
      ],
    }),
  };
})();

// ===========================================================================
// The global economy: free trade
// ===========================================================================

// Shared domestic market for the trade diagrams: D_d and S_d cross at (45, 50).
const DD = [P(5, 90), P(85, 10)] as const;   // y = 95 - x
const SD = [P(5, 10), P(85, 90)] as const;   // y = x + 5
const onD = (y: number) => P(xAt(DD[0], DD[1], y), y);
const onS = (y: number) => P(xAt(SD[0], SD[1], y), y);
const domesticEq = cross(DD[0], DD[1], SD[0], SD[1]);
/** Domestic demand and supply, with the long "= domestic demand" wording by default. */
const demandD = (short = false) => short
  ? line('dd', 'D_d', RED, DD[0], DD[1])
  // Raised so the two-line label stays clear of the x-axis title.
  : line('dd', 'D_d =\ndomestic demand', RED, DD[0], DD[1], { labelOffset: { x: 6, y: -24 } });
const supplyD = (short = false) => line('sd', short ? 'S_d' : 'S_d =\ndomestic supply', BLUE, SD[0], SD[1]);
/** The world price line, ending short of the right edge so its two-line label fits. */
const WORLD_SUPPLY = 'world price =\nworld supply curve';
const W_END = 76;
/** A point with a dotted line down to the x axis only (and optionally a y-axis label). */
const dropX = (p: Point, xLabel: string, yLabel?: string, label = '', o: PointOpts = {}) => drop(p, xLabel, yLabel, label, { dropLines: 'x', ...o });
/** A point with a dotted line across to the y axis only. */
const dropY = (p: Point, yLabel: string, label = '', o: PointOpts = {}) => drop(p, undefined, yLabel, label, { dropLines: 'y', ...o });

// Tragakes Fig 14.1a
const worldMarket: DiagramTemplate = (() => {
  const D = [P(15, 85), P(85, 15)] as const, S = [P(15, 15), P(85, 85)] as const;
  const E = cross(D[0], D[1], S[0], S[1]);
  return {
    id: 'global-world-market-price',
    name: 'World market price',
    description: 'World demand and world supply determine the world price of a good.',
    unit: 'global',
    topic: 'International trade',
    keywords: ['world price', 'world demand', 'world supply', 'free trade', 'global market'],
    data: diagram({
      title: 'World market price',
      summary: 'The world price P_w is set where world demand D_w meets world supply S_w. A single country is too small to affect it, so it takes P_w as given.',
      x: 'Quantity (Q)', y: 'Price (P)',
      curves: [line('dw', 'D_w', RED, D[0], D[1]), line('sw', 'S_w', BLUE, S[0], S[1])],
      points: [dropY(E, 'P_w')],
    }),
  };
})();

// Tragakes Fig 14.1b
const freeTradeExports: DiagramTemplate = (() => {
  const pw = 62;
  const qd = onD(pw), qs = onS(pw);
  return {
    id: 'global-free-trade-exports',
    name: 'Free trade: exporting',
    description: 'With a world price above the domestic price, the country produces more than it consumes and exports the difference.',
    unit: 'global',
    topic: 'International trade',
    keywords: ['free trade', 'exports', 'world price', 'domestic supply', 'domestic demand', 'exporter'],
    data: diagram({
      title: 'Free trade: the country exports',
      summary: 'The world price P_w is above the domestic equilibrium price P_d. Domestic consumers buy Q_d, domestic producers supply Q_s, and the difference Q_s - Q_d is exported.',
      x: 'Quantity (Q)', y: 'Price (P)',
      curves: [demandD(), supplyD(), hline('pw', WORLD_SUPPLY, GREEN, pw, 0, W_END)],
      points: [dropY(domesticEq, 'P_d'), dropX(qd, 'Q_d', 'P_w'), dropX(qs, 'Q_s')],
      arrows: [brace('exports', P(qd.x, pw + 2), P(qs.x, pw + 2), 'exports', 'up')],
    }),
  };
})();

// Tragakes Fig 14.1c
const freeTradeImports: DiagramTemplate = (() => {
  const pw = 30;
  const qs = onS(pw), qd = onD(pw);
  return {
    id: 'global-free-trade-imports',
    name: 'Free trade: importing',
    description: 'With a world price below the domestic price, the country consumes more than it produces and imports the difference.',
    unit: 'global',
    topic: 'International trade',
    keywords: ['free trade', 'imports', 'world price', 'domestic supply', 'domestic demand', 'importer', 'world supply'],
    data: diagram({
      title: 'Free trade: the country imports',
      summary: 'The world price P_w is below the domestic equilibrium price P_d. Domestic producers supply Q_s, consumers buy Q_d, and the difference Q_d - Q_s is imported. The world supply curve is perfectly elastic at P_w.',
      x: 'Quantity (Q)', y: 'Price (P)',
      curves: [demandD(), supplyD(), hline('sw', WORLD_SUPPLY, GREEN, pw, 0, W_END)],
      points: [dropY(domesticEq, 'P_d'), dropX(qs, 'Q_s', 'P_w'), dropX(qd, 'Q_d')],
      arrows: [brace('imports', P(qs.x, pw - 2), P(qd.x, pw - 2), 'imports', 'down')],
    }),
  };
})();

// Tragakes Fig 14.3 (and extra p610 panel i)
const absoluteAdvantage: DiagramTemplate = {
  id: 'global-absolute-advantage',
  name: 'Absolute advantage',
  description: 'Two straight-line PPCs where each country can produce more of one good than the other country.',
  unit: 'global',
  topic: 'Comparative advantage',
  hl: true,
  keywords: ['absolute advantage', 'specialisation', 'gains from trade', 'ppc', 'two countries'],
  data: diagram({
    title: 'Absolute advantage',
    summary: 'Country A can produce more of good Y (8 vs 3) and country B more of good X (6 vs 4), so each has an absolute advantage in one good. With specialisation and trade both can consume at points such as E and F, outside their own PPCs.',
    x: 'Good X', y: 'Good Y', xRange: [0, 10], yRange: [0, 10],
    curves: [
      line('ppc-a', "Country A's PPC", VIOLET, P(0, 8), P(4, 0), { labelPosition: 'start', labelOffset: { x: 53, y: 76 } }),
      line('ppc-b', "Country B's PPC", TEAL, P(0, 3), P(6, 0), { labelOffset: { x: -61, y: -36 } }),
    ],
    points: [
      dot(P(0, 8), 'A', 'top-right'),
      dot(P(4, 0), 'B', 'top-right'),
      dot(P(0, 3), 'C', 'top-right'),
      dot(P(6, 0), 'D', 'top-right'),
      dot(P(2.7, 4.4), 'E', 'right'),
      dot(P(3.9, 1.7), 'F', 'right'),
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => yTick(v, String(v))),
      ...[1, 2, 3, 4, 5, 6, 7, 8].map(v => xTick(v, String(v))),
    ],
  }),
};

// Tragakes Fig 14.4 (and extra p610 panel iii)
const comparativeAdvantage: DiagramTemplate = {
  id: 'global-comparative-advantage',
  name: 'Comparative advantage',
  description: 'Two straight-line PPCs with different slopes, so the countries face different opportunity costs.',
  unit: 'global',
  topic: 'Comparative advantage',
  hl: true,
  keywords: ['comparative advantage', 'opportunity cost', 'specialisation', 'gains from trade', 'ppc', 'two countries', 'absolute advantage in both'],
  data: diagram({
    title: 'Comparative advantage',
    summary: 'Country B has an absolute advantage in both goods, but the opportunity costs differ: country A gives up 2 units of Y per unit of X, country B only 0.5. B has a comparative advantage in good X and A in good Y, so both gain from specialising and trading.',
    x: 'Good X', y: 'Good Y', xRange: [0, 60], yRange: [0, 30],
    curves: [
      line('ppc-a', "Country A's PPC", VIOLET, P(0, 20), P(10, 0), { labelOffset: { x: -30, y: -68 } }),
      line('ppc-b', "Country B's PPC", TEAL, P(0, 25), P(50, 0), { labelOffset: { x: -223, y: -151 } }),
    ],
    points: [
      ...[5, 10, 15, 20, 25].map(v => yTick(v, String(v))),
      ...[10, 20, 30, 40, 50].map(v => xTick(v, String(v))),
    ],
  }),
};

// Tragakes Fig 14.5 (and extra p610 panel ii)
const identicalCosts: DiagramTemplate = {
  id: 'global-identical-opportunity-costs',
  name: 'Identical opportunity costs',
  description: 'Two parallel straight-line PPCs: the countries have the same opportunity costs, so there are no gains from trade.',
  unit: 'global',
  topic: 'Comparative advantage',
  hl: true,
  keywords: ['comparative advantage', 'no gains from trade', 'same opportunity cost', 'parallel ppc', 'two countries'],
  data: diagram({
    title: 'Identical opportunity costs: no gains from trade',
    summary: "The two PPCs are parallel, so both countries give up the same amount of good Y for each unit of good X. Neither has a comparative advantage and there are no gains from specialisation and trade, even though country A has an absolute advantage in both goods.",
    x: 'Good X', y: 'Good Y',
    curves: [
      line('ppc-a', "Country A's PPC", VIOLET, P(0, 80), P(70, 0), { labelOffset: { x: -218, y: -165 } }),
      line('ppc-b', "Country B's PPC", TEAL, P(0, 60), P(52.5, 0), { labelOffset: { x: -264, y: -43 } }),
    ],
  }),
};

// ===========================================================================
// The global economy: trade protection
// ===========================================================================

// World price and the protected price used by the tariff and quota diagrams.
const PW = 25, PT = 40;
const Q1 = onS(PW), Q2 = onS(PT), Q3 = onD(PT), Q4 = onD(PW);

/** Bottom-of-chart import braces shared by the tariff and quota diagrams. */
const importBraces = (withWhat: string): Arrow[] => [
  brace('imports-with', P(Q2.x, 18), P(Q3.x, 18), `imports with ${withWhat}`, 'down'),
  brace('imports-without', P(Q1.x, 10), P(Q4.x, 10), `imports without ${withWhat}`, 'down'),
];
/** The tariff: a double-headed arrow between the two price lines, right of Q_4. */
const tariffSpan = () => span('tariff', P(73, PW), P(73, PT), 'tariff');
/** The tariff and quota diagrams' drop lines: Q_1 to Q_4 down to the x axis. */
const importPoints = (pHigh: string): AnnotationPoint[] =>
  [dropX(Q1, 'Q_1', 'P_w'), dropX(Q2, 'Q_2', pHigh), dropX(Q3, 'Q_3'), dropX(Q4, 'Q_4')];
const worldSupply = () => hline('sw', WORLD_SUPPLY, GREEN, PW, 0, W_END);

// Tragakes Fig 14.6a
const tariffImports: DiagramTemplate = {
  id: 'global-tariff',
  name: 'Tariff',
  description: 'A tariff raises the domestic price from the world price, cutting imports and raising government revenue.',
  unit: 'global',
  topic: 'Trade protection',
  keywords: ['tariff', 'protectionism', 'import tax', 'imports', 'government revenue', 'world price', 'trade protection'],
  data: diagram({
    title: 'Effects of a tariff',
    summary: 'A tariff raises the price from P_w to P_w + t. Domestic production rises from Q_1 to Q_2, consumption falls from Q_4 to Q_3, and imports shrink from Q_1Q_4 to Q_2Q_3. The shaded rectangle is the government tariff revenue.',
    x: 'Quantity (Q)', y: 'Price (P)',
    curves: [demandD(), supplyD(), worldSupply(), hline('swt', 'world price + tariff', AMBER, PT, 0, W_END)],
    points: [dropY(domesticEq, 'P_d'), ...importPoints('P_{w+t}')],
    regions: [rect('revenue', 'government\nrevenue', FILL_REVENUE, Q2.x, PW, Q3.x, PT)],
    arrows: [tariffSpan(), ...importBraces('tariff')],
  }),
};

// Tragakes Fig 14.6b
const tariffWelfare: DiagramTemplate = {
  id: 'global-tariff-welfare',
  name: 'Tariff: welfare effects',
  description: 'The tariff diagram with areas a to g marking the changes in consumer surplus, producer surplus, revenue and welfare loss.',
  unit: 'global',
  topic: 'Trade protection',
  keywords: ['tariff', 'welfare loss', 'deadweight loss', 'consumer surplus', 'producer surplus', 'government revenue', 'protectionism', 'stakeholders'],
  data: diagram({
    title: 'Welfare effects of a tariff',
    summary: 'Consumer surplus falls by c + d + e + f. Producer surplus rises by c and the government gains tariff revenue e. Triangles d (inefficient domestic production) and f (lost consumption) are the welfare (deadweight) loss.',
    x: 'Quantity (Q)', y: 'Price (P)',
    curves: [demandD(), supplyD(), worldSupply(), hline('swt', 'world price + tariff', AMBER, PT, 0, W_END)],
    points: importPoints('P_{w+t}'),
    regions: [
      region('d', '', FILL_LOSS, [Q1, Q2, P(Q2.x, PW)]),
      rect('e', '', FILL_REVENUE, Q2.x, PW, Q3.x, PT),
      region('f', '', FILL_LOSS, [Q3, P(Q3.x, PW), Q4]),
    ],
    labels: [
      text('a', 14, 46, 'a'), text('b', 45, 42.5, 'b'), text('c', 10, 31, 'c'),
      text('d', 31, 27.5, 'd'), text('e', 45, 31, 'e'), text('f', 59.5, 27.5, 'f'), text('g', 10, 19, 'g'),
      text('loss', 72, 56, 'welfare loss = d + f'),
    ],
    arrows: [tariffSpan(), ...importBraces('tariff')],
  }),
};

// The domestic supply plus the import quota: S_d shifted right by the quota, above P_w.
const QUOTA = Q3.x - Q2.x;
const SDQ = [P(Q1.x + QUOTA, PW), P(85, 85 + 5 - QUOTA)] as const; // y = x - 15 for the default numbers
const quotaSupply = () => line('sdq', 'S_dq =\ndomestic supply\nplus quota', BLUE, SDQ[0], SDQ[1], { strokeDasharray: '6,4' });
const quotaSpan = () => span('quota', onS(62), P(onS(62).x + QUOTA, 62), 'quota');

// Tragakes Fig 14.8a (14.9 shows how it is built from the tariff diagram)
const quotaImports: DiagramTemplate = {
  id: 'global-import-quota',
  name: 'Import quota',
  description: 'An import quota adds a fixed quantity to domestic supply above the world price, raising the domestic price and cutting imports.',
  unit: 'global',
  topic: 'Trade protection',
  keywords: ['quota', 'import quota', 'protectionism', 'imports', 'quota revenue', 'quota rent', 'import licences', 'trade protection'],
  data: diagram({
    title: 'Effects of an import quota',
    summary: 'The quota limits imports to Q_2Q_3. Supply becomes S_d up to P_w and S_dq (domestic supply plus the quota) above it, so the price rises to P_q. The shaded rectangle is the quota revenue, earned by whoever holds the import licences.',
    x: 'Quantity (Q)', y: 'Price (P)',
    curves: [demandD(), supplyD(), quotaSupply(), worldSupply()],
    points: [dropY(domesticEq, 'P_d'), ...importPoints('P_q')],
    // Label above S_dq, which crosses the rectangle diagonally.
    regions: [{ ...rect('revenue', 'quota\nrevenue', FILL_REVENUE, Q2.x, PW, Q3.x, PT), labelPoint: P(41, 35.5) }],
    arrows: [quotaSpan(), ...importBraces('quota')],
  }),
};

// Tragakes Fig 14.8b
const quotaWelfare: DiagramTemplate = {
  id: 'global-import-quota-welfare',
  name: 'Import quota: welfare effects',
  description: 'The import quota diagram with areas a to g marking the changes in consumer surplus, producer surplus, quota revenue and welfare loss.',
  unit: 'global',
  topic: 'Trade protection',
  keywords: ['quota', 'welfare loss', 'deadweight loss', 'consumer surplus', 'producer surplus', 'quota rent', 'protectionism', 'stakeholders'],
  data: diagram({
    title: 'Welfare effects of an import quota',
    summary: 'Consumer surplus falls by c + d + e + f and domestic producer surplus rises by c. Area e is quota revenue; if it goes to foreign exporters it is lost to the importing country, so the welfare loss is d + e + f (d + f if domestic importers or the government keep it).',
    x: 'Quantity (Q)', y: 'Price (P)',
    curves: [demandD(), supplyD(), quotaSupply(), worldSupply()],
    points: importPoints('P_q'),
    regions: [
      region('d', '', FILL_LOSS, [Q1, Q2, P(Q2.x, PW)]),
      rect('e', '', FILL_REVENUE, Q2.x, PW, Q3.x, PT),
      region('f', '', FILL_LOSS, [Q3, P(Q3.x, PW), Q4]),
    ],
    labels: [
      text('a', 14, 55, 'a'), text('b', 45, 42.5, 'b'), text('c', 10, 31, 'c'),
      text('d', 31, 27.5, 'd'), text('e', 40.5, 34.5, 'e'), text('e2', 50.5, 29, 'e'), text('f', 59.5, 27.5, 'f'), text('g', 10, 19, 'g'),
      text('loss', 81, 44, 'welfare loss = d + e + f'),
    ],
    arrows: [quotaSpan(), ...importBraces('quota')],
  }),
};

// Tragakes Fig 14.12a
const productionSubsidy: DiagramTemplate = (() => {
  const pws = 40, sub = pws - PW;
  const SS = [P(15, 15 + 5 - sub), P(90, 90 + 5 - sub)] as const; // S_d shifted down by the subsidy
  const q1 = onS(PW), q3 = onS(pws), q2 = onD(PW);
  return {
    id: 'global-production-subsidy',
    name: 'Production subsidy (trade)',
    description: 'A subsidy to domestic producers of an imported good shifts domestic supply right, raising domestic output and cutting imports.',
    unit: 'global',
    topic: 'Trade protection',
    keywords: ['production subsidy', 'subsidy', 'protectionism', 'imports', 'domestic producers', 'welfare loss', 'trade protection'],
    data: diagram({
      title: 'Effects of a production subsidy',
      summary: 'The subsidy shifts domestic supply from S_d to S_s. Producers now receive P_w + s per unit, so domestic output rises from Q_1 to Q_3 and imports fall from Q_1Q_2 to Q_3Q_2. Consumers still pay P_w. Area a is the gain in producer surplus; triangle b is the welfare loss from inefficient domestic production.',
      x: 'Quantity (Q)', y: 'Price (P)',
      curves: [
        demandD(true), supplyD(true),
        line('ss', 'S_s', BLUE, SS[0], SS[1], { strokeDasharray: '6,4' }),
        hline('sw', 'S_w', GREEN, PW, 0, 90),
      ],
      points: [dropX(q1, 'Q_1', 'P_w'), drop(q3, 'Q_3', 'P_{w+s}'), dropX(q2, 'Q_2')],
      regions: [region('b', '', FILL_LOSS, [q1, q3, P(q3.x, PW)])],
      labels: [text('a', 9, 31, 'a'), text('b', 30.5, 27.5, 'b')],
      arrows: [
        shift('s1', onS(58), P(onS(58).x + sub, 58), 0.2),
        shift('s2', onS(72), P(onS(72).x + sub, 72), 0.2),
      ],
    }),
  };
})();

// Tragakes Fig 14.13a
const exportSubsidy: DiagramTemplate = (() => {
  const pw = 60, pws = 72, sub = pws - pw;
  const q1 = onD(pw), q3 = onD(pws), q2 = onS(pw), q4 = onS(pws);
  const SS = [P(30, 30 + 5 - sub), P(85, 85 + 5 - sub)] as const;
  return {
    id: 'global-export-subsidy',
    name: 'Export subsidy',
    description: 'A per-unit subsidy on exports raises the price producers receive, increasing exports and raising the domestic price.',
    unit: 'global',
    topic: 'Trade protection',
    keywords: ['export subsidy', 'subsidy', 'exports', 'protectionism', 'dumping', 'welfare loss', 'trade protection'],
    data: diagram({
      title: 'Effects of an export subsidy',
      summary: 'Exporters receive P_w + s, so domestic producers sell abroad unless the home price also rises to P_w + s. Output rises from Q_2 to Q_4, domestic consumption falls from Q_1 to Q_3 and exports grow from Q_1Q_2 to Q_3Q_4. Consumers lose a + b, producers gain a + b + c, the subsidy costs b + c + d, and b + d is the welfare loss.',
      x: 'Quantity (Q)', y: 'Price (P)',
      curves: [
        demandD(true), supplyD(true),
        line('ss', 'S_s', BLUE, SS[0], SS[1], { strokeDasharray: '6,4' }),
        hline('pw', 'P_w', GREEN, pw, 0, 90),
        hline('pws', 'P_{w+s}', AMBER, pws, 0, 90),
      ],
      points: [dropX(q3, 'Q_3', 'P_{w+s}'), dropX(q1, 'Q_1', 'P_w'), dropX(q2, 'Q_2'), dropX(q4, 'Q_4')],
      regions: [
        region('b', '', FILL_LOSS, [q3, q1, P(q3.x, pw)]),
        region('d', '', FILL_LOSS, [q2, q4, P(q4.x, pw)]),
      ],
      labels: [
        text('a', 10, 64.5, 'a'), text('b', 27, 62, 'b'), text('c', 45, 64.5, 'c'), text('d', 63, 62, 'd'),
      ],
      arrows: [
        shift('s1', onS(30), P(onS(30).x + sub, 30), 0.15),
        shift('s2', onS(45), P(onS(45).x + sub, 45), 0.15),
        brace('exports-before', P(q1.x, 18), P(q2.x, 18), 'exports before', 'down'),
        brace('exports-after', P(q3.x, 10), P(q4.x, 10), 'exports with subsidy', 'down'),
      ],
    }),
  };
})();

// ===========================================================================
// The global economy: exchange rates
// ===========================================================================

const FX_Y = '€ per $ = price of $ in terms of €';
const FX_X = 'Quantity of $';
const FX_Y_EURO = '$ per € = price of € in terms of $';
const FX_X_EURO = 'Quantity of €';

// Tragakes Fig 16.1a
const fxDetermination: DiagramTemplate = (() => {
  const D = [P(10, 90), P(90, 10)] as const, S = [P(10, 10), P(90, 90)] as const;
  const E = cross(D[0], D[1], S[0], S[1]);
  const hi = 72, lo = 28;
  const dHi = P(xAt(D[0], D[1], hi), hi), sHi = P(xAt(S[0], S[1], hi), hi);
  const sLo = P(xAt(S[0], S[1], lo), lo), dLo = P(xAt(D[0], D[1], lo), lo);
  return {
    id: 'global-exchange-rate-determination',
    name: 'Floating exchange rate',
    description: 'The demand for and supply of a currency determine its equilibrium exchange rate in a floating system.',
    unit: 'global',
    topic: 'Exchange rates',
    keywords: ['exchange rate', 'floating', 'currency market', 'demand for currency', 'supply of currency', 'excess supply', 'excess demand', 'forex'],
    data: diagram({
      title: 'Exchange rate determination',
      summary: 'The exchange rate settles at 0.67 euros per dollar, where the demand for dollars equals the supply of dollars. At 0.80 there is an excess supply of dollars that pushes the rate down; at 0.50 an excess demand for dollars pushes it up.',
      x: FX_X, y: FX_Y,
      curves: [line('d', 'D for $', RED, D[0], D[1]), line('s', 'S of $', BLUE, S[0], S[1])],
      points: [
        dropY(E, '0.67'),
        dropY(sHi, '0.80', '', { hideDot: true }),
        dropY(dLo, '0.50', '', { hideDot: true }),
      ],
      labels: [text('eq', 79, E.y, 'equilibrium\nexchange rate', { fontSize: 13 })],
      arrows: [
        brace('es', P(dHi.x, hi + 1.5), P(sHi.x, hi + 1.5), 'excess supply of $', 'up'),
        brace('ed', P(sLo.x, lo - 1.5), P(dLo.x, lo - 1.5), 'excess demand for $', 'down'),
        arrow('eq-arrow', P(69, E.y), P(E.x + 3, E.y)),
      ],
    }),
  };
})();

interface FxShiftSpec {
  id: string; name: string; description: string; title: string; summary: string; keywords: string[];
  d1: readonly [Point, Point]; d2?: readonly [Point, Point];
  s1: readonly [Point, Point]; s2?: readonly [Point, Point];
  /** Heights at which to draw the two shift arrows. */
  arrowYs: [number, number];
}

// Tragakes Fig 16.2a-d share one builder: one curve shifts, the other stays.
function fxShift(spec: FxShiftSpec): DiagramTemplate {
  const { d1, d2, s1, s2 } = spec;
  const e1 = cross(d1[0], d1[1], s1[0], s1[1]);
  const e2 = cross((d2 ?? d1)[0], (d2 ?? d1)[1], (s2 ?? s1)[0], (s2 ?? s1)[1]);
  const moving = d2 ? [d1, d2] : [s1, s2!];
  const curves: Curve[] = [
    line('d1', d2 ? 'D_1' : 'D', RED, d1[0], d1[1]),
    ...(d2 ? [line('d2', 'D_2', RED, d2[0], d2[1])] : []),
    line('s1', s2 ? 'S_1' : 'S', BLUE, s1[0], s1[1]),
    ...(s2 ? [line('s2', 'S_2', BLUE, s2[0], s2[1])] : []),
  ];
  return {
    id: spec.id, name: spec.name, description: spec.description,
    unit: 'global', topic: 'Exchange rates', keywords: spec.keywords,
    data: diagram({
      title: spec.title, summary: spec.summary, x: FX_X, y: FX_Y,
      curves,
      points: [dropY(e1, 'e_1'), dropY(e2, 'e_2')],
      arrows: spec.arrowYs.map((y, i) => shift(`shift${i + 1}`,
        P(xAt(moving[0][0], moving[0][1], y), y), P(xAt(moving[1][0], moving[1][1], y), y), 0.2)),
    }),
  };
}

const FX_D1 = [P(15, 85), P(80, 20)] as const;      // y = 100 - x
const FX_D2 = [P(30, 85), P(95, 20)] as const;      // y = 115 - x
const FX_S = [P(10, 21), P(90, 69)] as const;       // y = 0.6x + 15
const FX_DSTEEP = [P(20, 90), P(70, 20)] as const;  // y = 118 - 1.4x
const FX_S_RIGHT = [P(10, 11), P(90, 59)] as const; // y = 0.6x + 5
const FX_S_LEFT = [P(5, 17), P(85, 65)] as const;   // y = 0.6x + 14

const fxAppreciationDemand = fxShift({
  id: 'global-appreciation-demand-increase',
  name: 'Appreciation: demand for currency rises',
  description: 'An increase in demand for a currency raises its exchange rate in a floating system.',
  title: 'Appreciation from an increase in demand',
  summary: 'Higher demand for dollars (for example more exports, inflows of investment or higher interest rates in the US) shifts D_1 to D_2, and the dollar appreciates from e_1 to e_2.',
  keywords: ['appreciation', 'exchange rate', 'demand for currency', 'increase', 'exports', 'interest rates', 'hot money', 'floating'],
  d1: FX_D1, d2: FX_D2, s1: FX_S, arrowYs: [74, 30],
});

const fxAppreciationSupply = fxShift({
  id: 'global-appreciation-supply-decrease',
  name: 'Appreciation: supply of currency falls',
  description: 'A fall in the supply of a currency raises its exchange rate in a floating system.',
  title: 'Appreciation from a decrease in supply',
  summary: 'A smaller supply of dollars (for example US residents buying fewer imports or investing less abroad) shifts S_1 to S_2, and the dollar appreciates from e_1 to e_2.',
  keywords: ['appreciation', 'exchange rate', 'supply of currency', 'decrease', 'imports', 'floating'],
  d1: FX_DSTEEP, s1: FX_S_RIGHT, s2: FX_S_LEFT, arrowYs: [55, 24],
});

const fxDepreciationDemand = fxShift({
  id: 'global-depreciation-demand-decrease',
  name: 'Depreciation: demand for currency falls',
  description: 'A fall in demand for a currency lowers its exchange rate in a floating system.',
  title: 'Depreciation from a decrease in demand',
  summary: 'Lower demand for dollars (for example fewer exports, less inward investment or lower US interest rates) shifts D_1 to D_2, and the dollar depreciates from e_1 to e_2.',
  keywords: ['depreciation', 'exchange rate', 'demand for currency', 'decrease', 'exports', 'interest rates', 'floating'],
  d1: FX_D2, d2: FX_D1, s1: FX_S, arrowYs: [74, 30],
});

const fxDepreciationSupply = fxShift({
  id: 'global-depreciation-supply-increase',
  name: 'Depreciation: supply of currency rises',
  description: 'An increase in the supply of a currency lowers its exchange rate in a floating system.',
  title: 'Depreciation from an increase in supply',
  summary: 'A larger supply of dollars (for example US residents buying more imports or investing more abroad) shifts S_1 to S_2, and the dollar depreciates from e_1 to e_2.',
  keywords: ['depreciation', 'exchange rate', 'supply of currency', 'increase', 'imports', 'capital outflow', 'floating'],
  d1: FX_DSTEEP, s1: FX_S_LEFT, s2: FX_S_RIGHT, arrowYs: [55, 24],
});

// Tragakes Fig 16.4a
// The fixed-rate diagrams keep the curves in the left two thirds, with the
// numbered notes on the right.
const FIX_D1 = [P(14, 80), P(63, 10)] as const;
const FIX_D2 = [P(4, 75), P(51, 8)] as const;
const FIX_S = [P(7, 10), P(60, 85)] as const;
const fixNote = (id: string, y: number, t: string) => text(id, 83, y, t, { fontSize: 13, color: SLATE });
const NOTE_DEMAND_FALLS = '1. Fall in demand for\nexports reduces\ndemand for €';

const fixedRateDemand: DiagramTemplate = (() => {
  const D1 = FIX_D1, D2 = FIX_D2, S = FIX_S;
  const A = cross(D1[0], D1[1], S[0], S[1]);
  const B = P(xAt(D2[0], D2[1], A.y), A.y);
  const C = cross(D2[0], D2[1], S[0], S[1]);
  return {
    id: 'global-fixed-rate-central-bank-buys',
    name: 'Fixed exchange rate: central bank buys',
    description: 'After demand for the currency falls, the central bank buys its own currency to keep the exchange rate at the fixed level.',
    unit: 'global',
    topic: 'Exchange rates',
    keywords: ['fixed exchange rate', 'central bank', 'intervention', 'foreign currency reserves', 'buying currency', 'devaluation pressure'],
    data: diagram({
      title: 'Maintaining a fixed exchange rate: buying the currency',
      summary: 'The euro is fixed at $2.00. A fall in demand for the euro (D_1 to D_2) would push the exchange rate down to $1.50 at C. To hold it at the fixed rate, the central bank uses its foreign currency reserves to buy the excess euros BA, shifting demand back to D_1.',
      x: FX_X_EURO, y: FX_Y_EURO,
      curves: [line('d1', 'D_1 for €', RED, D1[0], D1[1]), line('d2', 'D_2 for €', RED, D2[0], D2[1]), line('s', 'S of €', BLUE, S[0], S[1])],
      points: [dropY(A, '2.00', 'A', { labelPosition: 'top' }), dot(B, 'B', 'top'), dropY(C, '1.50', 'C', { labelPosition: 'bottom' })],
      labels: [
        fixNote('n2', 66, '2. Central bank buys\nexcess €, increasing\ndemand for €'),
        fixNote('n1', 36, NOTE_DEMAND_FALLS),
      ],
      arrows: [
        shift('buy', P(xAt(D2[0], D2[1], 31), 31), P(xAt(D1[0], D1[1], 31), 31), 0.15, { label: '2' }),
        shift('fall', P(xAt(D1[0], D1[1], 20), 20), P(xAt(D2[0], D2[1], 20), 20), 0.15, { label: '1' }),
      ],
    }),
  };
})();

// Tragakes Fig 16.4b
const fixedRateSupply: DiagramTemplate = (() => {
  const D1 = FIX_D1, D2 = FIX_D2, S1 = FIX_S;
  const A = cross(D1[0], D1[1], S1[0], S1[1]);
  // S_2 is S_1 moved left just enough to cross D_2 at the fixed rate.
  const B = P(xAt(D2[0], D2[1], A.y), A.y);
  const dx = B.x - A.x;
  const S2 = [P(xAt(S1[0], S1[1], 25) + dx, 25), P(xAt(S1[0], S1[1], 85) + dx, 85)] as const;
  return {
    id: 'global-fixed-rate-supply-reduced',
    name: 'Fixed exchange rate: supply of currency cut',
    description: 'After demand for the currency falls, cutting imports reduces the supply of the currency so the fixed rate holds.',
    unit: 'global',
    topic: 'Exchange rates',
    keywords: ['fixed exchange rate', 'import controls', 'supply of currency', 'reduce imports', 'contractionary policy', 'protectionism'],
    data: diagram({
      title: 'Maintaining a fixed exchange rate: reducing supply',
      summary: 'The euro is fixed at $2.00 and demand for it falls from D_1 to D_2. If imports are reduced (by import controls or contractionary policies), fewer euros are supplied, so supply shifts from S_1 to S_2 and the new equilibrium B stays at the fixed rate.',
      x: FX_X_EURO, y: FX_Y_EURO,
      curves: [
        line('d1', 'D_1 for €', RED, D1[0], D1[1]), line('d2', 'D_2 for €', RED, D2[0], D2[1]),
        line('s1', 'S_1 of €', BLUE, S1[0], S1[1]), line('s2', 'S_2', BLUE, S2[0], S2[1]),
      ],
      points: [dropY(A, '2.00', 'A', { labelPosition: 'top' }), dot(B, 'B', 'top')],
      labels: [
        fixNote('n2', 66, '2. Imports are reduced,\nso the supply of €\nfalls'),
        fixNote('n1', 36, NOTE_DEMAND_FALLS),
      ],
      arrows: [
        shift('cut', P(xAt(S1[0], S1[1], 72), 72), P(xAt(S2[0], S2[1], 72), 72), 0.15, { label: '2' }),
        shift('fall', P(xAt(D1[0], D1[1], 22), 22), P(xAt(D2[0], D2[1], 22), 22), 0.15, { label: '1' }),
      ],
    }),
  };
})();

// Tragakes Fig 16.5
const peggedRate: DiagramTemplate = (() => {
  const S = [P(10, 10), P(90, 90)] as const;
  const D1 = [P(25, 75), P(90, 10)] as const;  // y = 100 - x
  const D2 = [P(20, 60), P(70, 10)] as const;  // y = 80 - x
  const D3 = [P(40, 80), P(90, 30)] as const;  // y = 120 - x
  const e1 = cross(D1[0], D1[1], S[0], S[1]), e2 = cross(D2[0], D2[1], S[0], S[1]), e3 = cross(D3[0], D3[1], S[0], S[1]);
  return {
    id: 'global-pegged-exchange-rate',
    name: 'Pegged exchange rate band',
    description: 'A currency pegged to a central rate may move only between an upper and a lower limit as demand shifts.',
    unit: 'global',
    topic: 'Exchange rates',
    keywords: ['pegged exchange rate', 'managed exchange rate', 'band', 'upper limit', 'lower limit', 'intervention', 'crawling peg'],
    data: diagram({
      title: 'A pegged exchange rate',
      summary: 'The currency is pegged at 2.00 and allowed to move between 1.90 and 2.10. Shifts in demand between D_2 and D_3 are tolerated; outside that band the central bank intervenes.',
      x: FX_X_EURO, y: FX_Y_EURO,
      curves: [
        line('s', 'S', BLUE, S[0], S[1]),
        line('d1', 'D_1', RED, D1[0], D1[1]), line('d2', 'D_2', RED, D2[0], D2[1]), line('d3', 'D_3', RED, D3[0], D3[1]),
      ],
      points: [dropY(e3, '2.10'), dropY(e1, '2.00'), dropY(e2, '1.90')],
    }),
  };
})();

// ===========================================================================
// The global economy: balance of payments
// ===========================================================================

// Tragakes Fig 16.7
const ppcTradeBalance: DiagramTemplate = (() => {
  const a = 75, b = 80;
  return {
    id: 'global-ppc-trade-deficit-surplus',
    name: 'PPC: trade deficit and surplus',
    description: 'A country with a trade deficit consumes outside its PPC; with a trade surplus it consumes inside it.',
    unit: 'global',
    topic: 'Balance of payments',
    keywords: ['trade deficit', 'trade surplus', 'ppc', 'current account', 'consumption', 'balance of trade'],
    data: diagram({
      title: 'Trade deficit and surplus on a PPC',
      summary: 'With a trade deficit (imports greater than exports) a country consumes at a point like C, outside its PPC. With a trade surplus it consumes at a point like D, inside its PPC.',
      x: 'Good X', y: 'Good Y',
      curves: [ppc('ppc', 'PPC', a, b)],
      points: [dot(P(62, 64), 'C', 'right'), dot(P(30, 40), 'D', 'right')],
      labels: [
        text('deficit', 70, 74, 'trade deficit', { fontSize: 13, color: SLATE }),
        text('surplus', 36, 32, 'trade surplus', { fontSize: 13, color: SLATE }),
      ],
    }),
  };
})();

// Tragakes Fig 17.1a
const caSurplusAppreciation: DiagramTemplate = (() => {
  const D1 = [P(10, 90), P(80, 20)] as const, D2 = [P(40, 90), P(90, 40)] as const, S = [P(15, 15), P(85, 85)] as const;
  const A = cross(D1[0], D1[1], S[0], S[1]);
  const B = P(xAt(D2[0], D2[1], A.y), A.y);
  const C = cross(D2[0], D2[1], S[0], S[1]);
  return {
    id: 'global-current-account-surplus-appreciation',
    name: 'Current account surplus: appreciation',
    description: 'A current account surplus means excess demand for the currency, which pushes the exchange rate up.',
    unit: 'global',
    topic: 'Balance of payments',
    hl: true,
    keywords: ['current account surplus', 'appreciation', 'exchange rate', 'balance of payments', 'exports', 'excess demand'],
    data: diagram({
      title: 'Current account surplus causes appreciation',
      summary: 'When exports rise, demand for dollars shifts from D_1 to D_2. At the old rate of 0.67 euros per dollar there is a current account surplus (AB). In a floating system the dollar appreciates to 0.90 at C, which reduces the surplus.',
      x: FX_X, y: FX_Y,
      curves: [line('d1', 'D_1 for $', RED, D1[0], D1[1]), line('d2', 'D_2 for $', RED, D2[0], D2[1]), line('s', 'S of $', BLUE, S[0], S[1])],
      points: [dot(A, 'A', 'top'), dropY(B, '0.67', 'B', { labelPosition: 'top-right' }), dropY(C, '0.90', 'C', { labelPosition: 'right' })],
    }),
  };
})();

// Tragakes Fig 17.1b
const caDeficitDepreciation: DiagramTemplate = (() => {
  const D = [P(10, 90), P(85, 15)] as const, S1 = [P(15, 15), P(80, 80)] as const, S2 = [P(35, 5), P(95, 65)] as const;
  const Dp = cross(D[0], D[1], S1[0], S1[1]);
  const E = P(xAt(S2[0], S2[1], Dp.y), Dp.y);
  const F = cross(D[0], D[1], S2[0], S2[1]);
  return {
    id: 'global-current-account-deficit-depreciation',
    name: 'Current account deficit: depreciation',
    description: 'A current account deficit means excess supply of the currency, which pushes the exchange rate down.',
    unit: 'global',
    topic: 'Balance of payments',
    hl: true,
    keywords: ['current account deficit', 'depreciation', 'exchange rate', 'balance of payments', 'imports', 'excess supply'],
    data: diagram({
      title: 'Current account deficit causes depreciation',
      summary: 'When imports rise, the supply of euros shifts from S_1 to S_2. At the old rate of 1.50 dollars per euro there is a current account deficit (DE). In a floating system the euro depreciates to 1.11 at F, which reduces the deficit.',
      x: FX_X_EURO, y: FX_Y_EURO,
      curves: [line('d', 'D for €', RED, D[0], D[1]), line('s1', 'S_1 of €', BLUE, S1[0], S1[1]), line('s2', 'S_2 of €', BLUE, S2[0], S2[1])],
      points: [dot(Dp, 'D', 'top'), dropY(E, '1.50', 'E', { labelPosition: 'right' }), dropY(F, '1.11', 'F', { labelPosition: 'top' })],
    }),
  };
})();

/** J-curve templates (Tragakes Fig 17.3a and b) differ only in where the trade balance starts. */
function jCurve(id: string, name: string, title: string, description: string, summary: string, start: number): DiagramTemplate {
  const t1 = 20;
  const knots = [P(0, start), P(t1, start), P(27, start - 17), P(37, start - 25), P(47, start - 18), P(58, 0), P(72, 24), P(88, 40)];
  return {
    id, name, description,
    unit: 'global',
    topic: 'Balance of payments',
    hl: true,
    keywords: ['j-curve', 'j curve', 'depreciation', 'devaluation', 'trade balance', 'marshall-lerner', 'current account', 'time lag'],
    data: diagram({
      title, summary,
      x: 'Time', y: 'Trade balance (X - M)', yRange: [-50, 50],
      // The x axis runs along a zero trade balance (X = M).
      curves: [spline('j', 'J-curve', VIOLET, knots)],
      labels: [
        text('balanced', -4.4, 1.6, '(X = M)', { fontSize: 12, color: SLATE }),
        text('surplus', 11.5, 20, 'trade surplus\n(X > M)', { fontSize: 13, color: SLATE }),
        text('deficit', 11.5, -30, 'trade deficit\n(X < M)', { fontSize: 13, color: SLATE }),
        text('dep', t1 + 17, -45, 'time of devaluation/depreciation', { fontSize: 13, color: SLATE }),
      ],
      arrows: [
        arrow('up', P(3, 3), P(3, 16), { color: SLATE }),
        arrow('down', P(3, -3), P(3, -12), { color: SLATE }),
        arrow('time', P(t1, start), P(t1, -40), { heads: 'none', color: GUIDE, width: 1, strokeDasharray: '4,4' }),
      ],
    }),
  };
}

const jCurveBalanced = jCurve(
  'global-j-curve',
  'J-curve',
  'J-curve effect',
  'After a depreciation the trade balance first worsens, then improves once demand for exports and imports becomes more elastic.',
  'Exports equal imports when the currency depreciates (or is devalued). In the short run import and export volumes barely change, so the trade balance (X - M) worsens. Over time, as demand becomes more price elastic (Marshall-Lerner condition), it improves and moves into surplus.',
  0,
);

const jCurveDeficit: DiagramTemplate = jCurve(
  'global-j-curve-from-deficit',
  'J-curve from a trade deficit',
  'J-curve effect starting from a deficit',
  'Starting from a trade deficit, a depreciation first deepens the deficit before the trade balance improves.',
  'The country has a trade deficit when its currency depreciates (or is devalued). The deficit first gets worse, because import and export volumes respond slowly, then the trade balance improves and eventually turns into a surplus.',
  -15,
);

// ===========================================================================
// Economic development
// ===========================================================================

// Tragakes Fig 18.3
const growthAndDevelopment: DiagramTemplate = (() => {
  const [a1, b1, a2, b2] = [55, 58, 82, 85];
  const A = ell(a1, b1, 55), B = ell(a1, b1, 30), C = ell(a2, b2, 68), D = ell(a2, b2, 44), E = ell(a2, b2, 25);
  return {
    id: 'development-growth-and-development-ppc',
    name: 'Growth and development on a PPC',
    description: 'A PPC with industrial goods and merit goods showing growth with and without development.',
    unit: 'development',
    topic: 'Economic development',
    keywords: ['economic development', 'economic growth', 'merit goods', 'industrial goods', 'ppc', 'education', 'health care', 'sustainable development'],
    data: diagram({
      title: 'Economic growth and economic development',
      summary: 'A to B: no growth but some development, as output shifts towards merit goods. B to C: growth (the PPC shifts out) with no development. B to D or E: growth with development, since more merit goods such as education and health care are produced.',
      x: 'Merit goods', y: 'Industrial goods',
      curves: [ppc('ppc1', 'PPC_1', a1, b1), ppc('ppc2', 'PPC_2', a2, b2)],
      points: [
        dot(A, 'A', 'top-right'), dot(B, 'B', 'bottom-left'),
        dot(C, 'C', 'top-right'), dot(D, 'D', 'top-right'), dot(E, 'E', 'right'),
      ],
      labels: [
        // Centres offset by half each line's length so the three lines start at the same x.
        text('n1', 66.7, 95, 'A to B: no economic growth, some development', { fontSize: 13, color: SLATE }),
        text('n2', 64.5, 89.5, 'B to C: economic growth, no development', { fontSize: 13, color: SLATE }),
        text('n3', 67.2, 84, 'B to D or E: economic growth with development', { fontSize: 13, color: SLATE }),
      ],
      arrows: [
        arrow('ab', lerp(A, B, 0.15), lerp(A, B, 0.85), { bend: 0.25 }),
        shift('up', ell(a1, b1, 82), ell(a2, b2, 82), 0.2),
        shift('right', ell(a1, b1, 8), ell(a2, b2, 8), 0.2),
      ],
    }),
  };
})();

// Tragakes Fig 19.1
const povertyCycle: DiagramTemplate = (() => {
  const nodes = [
    { id: 'income', x: 7.5, y: 38.5, w: 13, h: 5.6, t: 'Low\nincome' },
    { id: 'savings', x: 28, y: 38.5, w: 13, h: 5.6, t: 'Low\nsavings' },
    { id: 'investment', x: 48.5, y: 38.5, w: 13, h: 5.6, t: 'Low\ninvestment' },
    { id: 'physical', x: 35.25, y: 23, w: 12.4, h: 7.2, t: 'Low\nphysical\ncapital' },
    { id: 'human', x: 48.5, y: 23, w: 12.4, h: 7.2, t: 'Low\nhuman\ncapital' },
    { id: 'natural', x: 61.75, y: 23, w: 12.4, h: 7.2, t: 'Low\nnatural\ncapital' },
    { id: 'productivity', x: 48.5, y: 7, w: 20, h: 7, t: 'Low productivity\nof labour\nand land' },
    { id: 'growth', x: 7.5, y: 7, w: 13, h: 5.6, t: 'Low growth\nin income' },
  ];
  const boxes = nodes.map(n => box(n.id, n.x, n.y, n.w, n.h));
  return {
    id: 'development-poverty-cycle',
    name: 'Poverty cycle (poverty trap)',
    description: 'The vicious circle of low income, low saving and low investment that keeps a poor country poor.',
    unit: 'development',
    topic: 'Barriers to development',
    keywords: ['poverty cycle', 'poverty trap', 'vicious circle', 'low income', 'low savings', 'low investment', 'physical capital', 'human capital', 'natural capital', 'productivity', 'barriers to development', 'barriers to growth'],
    data: diagram({
      title: 'The poverty cycle (poverty trap)',
      summary: 'Low incomes leave little to save, so investment is low. Little is invested in physical, human and natural capital, so the productivity of labour and land stays low, income grows slowly and incomes stay low: the cycle repeats. Breaking it needs a boost to saving and investment, for example from aid, foreign investment or government spending.',
      x: '', y: '', xRange: FLOW_X, yRange: FLOW_Y, showAxes: false,
      curves: boxes.map(b => b.edge),
      regions: boxes.map(b => b.region),
      labels: [
        ...nodes.map(n => boxText(n.id, n.x, n.y, n.t, { fontSize: 13 })),
        text('title', 18, 23, 'the poverty cycle\n(a vicious circle)', { fontSize: 13, color: SLATE }),
      ],
      arrows: [
        flow('to-savings', P(14.4, 38.5), P(21.1, 38.5)),
        flow('to-investment', P(34.9, 38.5), P(41.6, 38.5)),
        flow('to-physical', P(45.5, 35.4), P(38.5, 27)),
        flow('to-human', P(48.5, 35.4), P(48.5, 27)),
        flow('to-natural', P(51.5, 35.4), P(58.5, 27)),
        flow('physical-to-productivity', P(38.5, 19), P(43.5, 10.9)),
        flow('human-to-productivity', P(48.5, 19), P(48.5, 10.9)),
        flow('natural-to-productivity', P(58.5, 19), P(53.5, 10.9)),
        flow('to-growth', P(38, 7), P(14.4, 7)),
        flow('to-income', P(7.5, 10.2), P(7.5, 35.3)),
      ],
    }),
  };
})();

// Tragakes Fig 20.2 (simplified: who gives aid and the types of aid)
const foreignAid: DiagramTemplate = (() => {
  const top = box('foreign-aid', 34, 40, 36, 5.4);
  const who = box('who', 16, 30.5, 20, 3.6), types = box('types', 52, 30.5, 20, 3.6);
  const leaves = [
    { id: 'oda', x: 8, head: 'ODA', body: 'official\ndevelopment\nassistance:\npublic aid' },
    { id: 'ngos', x: 24.6, head: 'NGOs', body: 'non-governmental\norganisations:\nprivate aid' },
    { id: 'humanitarian', x: 43.4, head: 'Humanitarian aid', body: 'food aid\nmedical aid\nemergency relief' },
    { id: 'development', x: 60, head: 'Development aid', body: 'project aid\nprogramme aid\ntechnical\nassistance\ndebt relief' },
  ];
  const leafBoxes = leaves.map(l => box(l.id, l.x, 19.5, 15, 12));
  const forms = [
    { id: 'humanitarian-forms', x: 43.4, t: 'grants\ngoods in kind' },
    { id: 'development-forms', x: 60, t: 'grants\nconcessional\nloans\ndebt forgiveness' },
  ];
  const formBoxes = forms.map(f => box(f.id, f.x, 6, 15, 7.5));
  const how = box('how', 24.6, 6, 15, 5.4);
  const all = [top, who, types, ...leafBoxes, ...formBoxes, how];
  const thin = { width: 2.5 };
  return {
    id: 'development-foreign-aid',
    name: 'Foreign aid overview',
    description: 'Who gives foreign aid (ODA and NGOs), the types of aid (humanitarian and development) and how each is offered.',
    unit: 'development',
    topic: 'Development strategies',
    keywords: ['foreign aid', 'aid', 'oda', 'official development assistance', 'ngo', 'ngos', 'non-governmental organisations', 'humanitarian aid', 'development aid', 'food aid', 'project aid', 'programme aid', 'technical assistance', 'debt relief', 'grants', 'concessional loans'],
    data: diagram({
      title: 'Overview of foreign aid',
      summary: 'Foreign aid is concessional and non-commercial. It is offered by governments and multilateral agencies as official development assistance (ODA) and by non-governmental organisations (NGOs) as private aid. Humanitarian aid (food, medical and emergency relief) is given as grants or goods in kind; development aid (project and programme aid, technical assistance, debt relief) as grants, concessional loans or debt forgiveness.',
      x: '', y: '', xRange: FLOW_X, yRange: FLOW_Y, showAxes: false,
      curves: all.map(b => b.edge),
      regions: all.map(b => b.region),
      labels: [
        boxText('foreign-aid', 34, 41, 'Foreign aid', { fontWeight: 'bold' }),
        boxText('foreign-aid-is', 34, 38.9, 'concessional and non-commercial', { fontSize: 13 }),
        boxText('who', 16, 30.5, 'Who offers aid?', { fontSize: 14, fontWeight: 'bold' }),
        boxText('types', 52, 30.5, 'Types of aid', { fontSize: 14, fontWeight: 'bold' }),
        ...leaves.map(l => boxText(`${l.id}-head`, l.x, 23.9, l.head, { fontSize: 13, fontWeight: 'bold' })),
        ...leaves.map(l => boxText(`${l.id}-body`, l.x, 18.6, l.body, { fontSize: 12 })),
        ...forms.map(f => boxText(f.id, f.x, 6, f.t, { fontSize: 12 })),
        boxText('how', 24.6, 6, 'How aid\nis offered', { fontSize: 13, fontWeight: 'bold' }),
      ],
      arrows: [
        flow('to-who', P(27, 37.3), P(19, 32.6), thin),
        flow('to-types', P(41, 37.3), P(49, 32.6), thin),
        flow('to-oda', P(13, 28.7), P(9.5, 25.8), thin),
        flow('to-ngos', P(19, 28.7), P(22.5, 25.8), thin),
        flow('to-humanitarian', P(49, 28.7), P(45.5, 25.8), thin),
        flow('to-development', P(55, 28.7), P(58.5, 25.8), thin),
        flow('humanitarian-how', P(43.4, 13.5), P(43.4, 10), { ...thin, strokeDasharray: '6,4' }),
        flow('development-how', P(60, 13.5), P(60, 10), { ...thin, strokeDasharray: '6,4' }),
      ],
    }),
  };
})();

// ===========================================================================

/**
 * Introduction (unit 'intro'), the global economy and economic development.
 * Order within a unit is the order the gallery shows them in.
 */
export const GLOBAL_TEMPLATES: DiagramTemplate[] = [
  // intro
  ppcBasic,
  ppcIncreasingCost,
  ppcConstantCost,
  ppcActualGrowth,
  ppcOutward,
  ppcInward,
  ppcNonParallel,
  circularFlow,
  leakagesInjectionsPipe,
  circularFlowLeakages,
  // global: free trade and comparative advantage
  worldMarket,
  freeTradeExports,
  freeTradeImports,
  absoluteAdvantage,
  comparativeAdvantage,
  identicalCosts,
  // global: trade protection
  tariffImports,
  tariffWelfare,
  quotaImports,
  quotaWelfare,
  productionSubsidy,
  exportSubsidy,
  // global: exchange rates
  fxDetermination,
  fxAppreciationDemand,
  fxAppreciationSupply,
  fxDepreciationDemand,
  fxDepreciationSupply,
  fixedRateDemand,
  fixedRateSupply,
  peggedRate,
  // global: balance of payments
  ppcTradeBalance,
  caSurplusAppreciation,
  caDeficitDepreciation,
  jCurveBalanced,
  jCurveDeficit,
  // development
  growthAndDevelopment,
  povertyCycle,
  foreignAid,
];
