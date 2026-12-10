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
const SLATE = '#64748b';    // reference lines
const LEADER = '#6b7280';   // leader lines from text to a curve

const FILL_REVENUE = 'rgba(245, 158, 11, 0.28)';
const FILL_LOSS = 'rgba(239, 68, 68, 0.25)';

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
/** A double-headed measuring arrow (imports, exports, tariff, excess supply...). */
const span = (id: string, from: Point, to: Point, label?: string, o: ArrowOpts = {}): Arrow =>
  arrow(id, from, to, { heads: 'both', ...(label ? { label } : {}), ...o });
/** A thin headless leader line from a text label to the curve it names. */
const leader = (id: string, from: Point, to: Point): Arrow => arrow(id, from, to, { heads: 'none', color: LEADER, width: 1 });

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
});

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
        dot(ell(a, b, 0), 'E', 'top-right'),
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
  const [a1, b1, a2, b2] = [55, 60, 78, 82];
  const A = ell(a1, b1, 45), B = ell(a2, b2, 45);
  return {
    id: 'intro-ppc-outward-shift',
    name: 'Economic growth: PPC shifts outward',
    description: 'The PPC shifts outward as the quantity or quality of resources increases.',
    unit: 'intro',
    topic: 'Production possibilities',
    keywords: ['ppc', 'economic growth', 'potential growth', 'outward shift', 'technology', 'more resources', 'investment', 'human capital'],
    data: diagram({
      title: 'Economic growth: outward shift of the PPC',
      summary: 'An increase in the quantity or quality of resources (or better technology) shifts the PPC outward from PPC_1 to PPC_2, so the economy can move from A to B.',
      x: 'Good X', y: 'Good Y',
      curves: [ppc('ppc1', 'PPC_1', a1, b1), ppc('ppc2', 'PPC_2', a2, b2)],
      points: [dot(A, 'A', 'bottom-left'), dot(B, 'B', 'top-right')],
      arrows: [
        shift('a1', A, B, 0.15),
        shift('a2', ell(a1, b1, 75), ell(a2, b2, 75), 0.2),
        shift('a3', ell(a1, b1, 15), ell(a2, b2, 15), 0.2),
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
// The global economy: free trade
// ===========================================================================

// Shared domestic market for the trade diagrams: D_d and S_d cross at (45, 50).
const DD = [P(5, 90), P(85, 10)] as const;   // y = 95 - x
const SD = [P(5, 10), P(85, 90)] as const;   // y = x + 5
const onD = (y: number) => P(xAt(DD[0], DD[1], y), y);
const onS = (y: number) => P(xAt(SD[0], SD[1], y), y);
const domesticEq = cross(DD[0], DD[1], SD[0], SD[1]);
const demandD = () => line('dd', 'D_d', RED, DD[0], DD[1]);
const supplyD = () => line('sd', 'S_d', BLUE, SD[0], SD[1]);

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
      points: [drop(E, 'Q_w', 'P_w')],
    }),
  };
})();

// Tragakes Fig 14.1b
const freeTradeExports: DiagramTemplate = (() => {
  const pw = 65;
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
      curves: [demandD(), supplyD(), hline('pw', 'P_w', GREEN, pw, 0, 90)],
      points: [drop(domesticEq, undefined, 'P_d'), drop(qd, 'Q_d', 'P_w'), drop(qs, 'Q_s')],
      arrows: [span('exports', P(qd.x, pw + 7), P(qs.x, pw + 7), 'exports')],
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
      summary: 'The world price P_w is below the domestic equilibrium price P_d. Domestic producers supply Q_s, consumers buy Q_d, and the difference Q_d - Q_s is imported. The world supply curve S_w is perfectly elastic at P_w.',
      x: 'Quantity (Q)', y: 'Price (P)',
      curves: [demandD(), supplyD(), hline('sw', 'S_w', GREEN, pw, 0, 90)],
      points: [drop(domesticEq, undefined, 'P_d'), drop(qs, 'Q_s', 'P_w'), drop(qd, 'Q_d')],
      arrows: [span('imports', P(qs.x, pw - 8), P(qd.x, pw - 8), 'imports')],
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
    curves: [line('ppc-a', '', VIOLET, P(0, 8), P(4, 0)), line('ppc-b', '', TEAL, P(0, 3), P(6, 0))],
    points: [
      dot(P(0, 8), 'A', 'top-right', { yLabel: '8' }),
      dot(P(4, 0), 'B', 'top-right', { xLabel: '4' }),
      dot(P(0, 3), 'C', 'top-right', { yLabel: '3' }),
      dot(P(6, 0), 'D', 'top-right', { xLabel: '6' }),
      dot(P(2.7, 4.4), 'E', 'right'),
      dot(P(3.9, 1.7), 'F', 'right'),
    ],
    labels: [
      text('lbl-a', 3.3, 6.5, "Country A's PPC", { color: VIOLET }),
      text('lbl-b', 6.4, 2.2, "Country B's PPC", { color: TEAL }),
    ],
    arrows: [leader('ld-a', P(2.5, 6.3), P(1.3, 5.4)), leader('ld-b', P(5.6, 2), P(4.6, 0.7))],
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
    curves: [line('ppc-a', '', VIOLET, P(0, 20), P(10, 0)), line('ppc-b', '', TEAL, P(0, 25), P(50, 0))],
    points: [
      dot(P(0, 20), '', 'top-right', { yLabel: '20' }),
      dot(P(10, 0), '', 'top-right', { xLabel: '10' }),
      dot(P(0, 25), '', 'top-right', { yLabel: '25' }),
      dot(P(50, 0), '', 'top-right', { xLabel: '50' }),
    ],
    labels: [
      text('lbl-a', 19.5, 6, "Country A's PPC", { color: VIOLET }),
      text('lbl-b', 40, 16.5, "Country B's PPC", { color: TEAL }),
    ],
    arrows: [leader('ld-a', P(13, 6.4), P(7.5, 5)), leader('ld-b', P(35, 15.8), P(30, 10))],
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
    curves: [line('ppc-a', '', VIOLET, P(0, 80), P(70, 0)), line('ppc-b', '', TEAL, P(0, 60), P(52.5, 0))],
    labels: [
      text('lbl-a', 80, 45, "Country A's PPC", { color: VIOLET }),
      text('lbl-b', 80, 31, "Country B's PPC", { color: TEAL }),
    ],
    arrows: [
      leader('ld-a', P(70, 43.5), P(52, 80 - (8 / 7) * 52)),
      leader('ld-b', P(70, 29.5), P(46, 60 - (8 / 7) * 46)),
    ],
  }),
};

// ===========================================================================
// The global economy: trade protection
// ===========================================================================

// World price and the protected price used by the tariff and quota diagrams.
const PW = 25, PT = 40;
const Q1 = onS(PW), Q2 = onS(PT), Q3 = onD(PT), Q4 = onD(PW);

/** Bottom-of-chart import brackets shared by the tariff and quota diagrams. */
const importSpans = (withWhat: string): Arrow[] => [
  span('imports-with', P(Q2.x, 15), P(Q3.x, 15), `imports with ${withWhat}`),
  span('imports-without', P(Q1.x, 4), P(Q4.x, 4), `imports without ${withWhat}`),
];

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
    curves: [demandD(), supplyD(), hline('sw', 'S_w', GREEN, PW, 0, 90), hline('swt', 'S_w + tariff', AMBER, PT, 0, 90)],
    points: [
      drop(domesticEq, undefined, 'P_d'),
      drop(Q1, 'Q_1', 'P_w'), drop(Q2, 'Q_2', 'P_{w+t}'), drop(Q3, 'Q_3'), drop(Q4, 'Q_4'),
    ],
    regions: [rect('revenue', 'Tariff revenue', FILL_REVENUE, Q2.x, PW, Q3.x, PT)],
    arrows: [span('tariff', P(80, PW), P(80, PT), 'tariff'), ...importSpans('tariff')],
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
    curves: [demandD(), supplyD(), hline('sw', 'S_w', GREEN, PW, 0, 90), hline('swt', 'S_w + tariff', AMBER, PT, 0, 90)],
    points: [drop(Q1, 'Q_1', 'P_w'), drop(Q2, 'Q_2', 'P_{w+t}'), drop(Q3, 'Q_3'), drop(Q4, 'Q_4')],
    regions: [
      region('d', '', FILL_LOSS, [Q1, Q2, P(Q2.x, PW)]),
      rect('e', '', FILL_REVENUE, Q2.x, PW, Q3.x, PT),
      region('f', '', FILL_LOSS, [Q3, P(Q3.x, PW), Q4]),
    ],
    labels: [
      text('a', 14, 46, 'a'), text('b', 45, 42.5, 'b'), text('c', 10, 31, 'c'),
      text('d', 31, 27.5, 'd'), text('e', 45, 31, 'e'), text('f', 59.5, 27.5, 'f'), text('g', 10, 19, 'g'),
      text('loss', 76, 56, 'welfare loss = d + f'),
    ],
    arrows: [span('tariff', P(80, PW), P(80, PT), 'tariff'), ...importSpans('tariff')],
  }),
};

// The domestic supply plus the import quota: S_d shifted right by the quota, above P_w.
const QUOTA = Q3.x - Q2.x;
const SDQ = [P(Q1.x + QUOTA, PW), P(85, 85 + 5 - QUOTA)] as const; // y = x - 15 for the default numbers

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
    summary: 'The quota limits imports to Q_2Q_3. Supply becomes S_d up to P_w and S_{d+q} (domestic supply plus the quota) above it, so the price rises to P_q. The shaded rectangle is the quota revenue, earned by whoever holds the import licences.',
    x: 'Quantity (Q)', y: 'Price (P)',
    curves: [
      demandD(), supplyD(),
      line('sdq', 'S_{d+q}', BLUE, SDQ[0], SDQ[1], { strokeDasharray: '6,4' }),
      hline('sw', 'S_w', GREEN, PW, 0, 90),
    ],
    points: [
      drop(domesticEq, undefined, 'P_d'),
      drop(Q1, 'Q_1', 'P_w'), drop(Q2, 'Q_2', 'P_q'), drop(Q3, 'Q_3'), drop(Q4, 'Q_4'),
    ],
    regions: [rect('revenue', 'Quota revenue', FILL_REVENUE, Q2.x, PW, Q3.x, PT)],
    arrows: [span('quota', onS(62), P(onS(62).x + QUOTA, 62), 'quota'), ...importSpans('quota')],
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
    curves: [
      demandD(), supplyD(),
      line('sdq', 'S_{d+q}', BLUE, SDQ[0], SDQ[1], { strokeDasharray: '6,4' }),
      hline('sw', 'S_w', GREEN, PW, 0, 90),
    ],
    points: [drop(Q1, 'Q_1', 'P_w'), drop(Q2, 'Q_2', 'P_q'), drop(Q3, 'Q_3'), drop(Q4, 'Q_4')],
    regions: [
      region('d', '', FILL_LOSS, [Q1, Q2, P(Q2.x, PW)]),
      rect('e', '', FILL_REVENUE, Q2.x, PW, Q3.x, PT),
      region('f', '', FILL_LOSS, [Q3, P(Q3.x, PW), Q4]),
    ],
    labels: [
      text('a', 14, 55, 'a'), text('b', 45, 42.5, 'b'), text('c', 10, 31, 'c'),
      text('d', 31, 27.5, 'd'), text('e', 41, 34, 'e'), text('f', 59.5, 27.5, 'f'), text('g', 10, 19, 'g'),
      text('loss', 80, 44, 'welfare loss = d + e + f'),
    ],
    arrows: [span('quota', onS(62), P(onS(62).x + QUOTA, 62), 'quota'), ...importSpans('quota')],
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
        demandD(), supplyD(),
        line('ss', 'S_s', BLUE, SS[0], SS[1], { strokeDasharray: '6,4' }),
        hline('sw', 'S_w', GREEN, PW, 0, 90),
      ],
      points: [drop(q1, 'Q_1', 'P_w'), drop(q3, 'Q_3', 'P_{w+s}'), drop(q2, 'Q_2')],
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
        demandD(), supplyD(),
        line('ss', 'S_s', BLUE, SS[0], SS[1], { strokeDasharray: '6,4' }),
        hline('pw', 'P_w', GREEN, pw, 0, 90),
        hline('pws', 'P_{w+s}', AMBER, pws, 0, 90),
      ],
      points: [drop(q3, 'Q_3', 'P_{w+s}'), drop(q1, 'Q_1', 'P_w'), drop(q2, 'Q_2'), drop(q4, 'Q_4')],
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
        span('exports-before', P(q1.x, 16), P(q2.x, 16), 'exports before'),
        span('exports-after', P(q3.x, 4), P(q4.x, 4), 'exports with subsidy'),
      ],
    }),
  };
})();

// ===========================================================================
// The global economy: exchange rates
// ===========================================================================

const FX_Y = '€ per $';
const FX_X = 'Quantity of $';

// Tragakes Fig 16.1a
const fxDetermination: DiagramTemplate = (() => {
  const D = [P(10, 90), P(90, 10)] as const, S = [P(10, 10), P(90, 90)] as const;
  const E = cross(D[0], D[1], S[0], S[1]);
  const hi = 72, lo = 28;
  return {
    id: 'global-exchange-rate-determination',
    name: 'Floating exchange rate',
    description: 'The demand for and supply of a currency determine its equilibrium exchange rate in a floating system.',
    unit: 'global',
    topic: 'Exchange rates',
    keywords: ['exchange rate', 'floating', 'currency market', 'demand for currency', 'supply of currency', 'excess supply', 'excess demand', 'forex'],
    data: diagram({
      title: 'Exchange rate determination',
      summary: 'The exchange rate settles at e_e, where the demand for dollars equals the supply of dollars. Above it there is an excess supply of dollars that pushes the rate down; below it an excess demand pushes the rate up.',
      x: FX_X, y: FX_Y,
      curves: [
        line('d', 'D_$', RED, D[0], D[1]), line('s', 'S_$', BLUE, S[0], S[1]),
        hline('hi', '', SLATE, hi, 0, xAt(S[0], S[1], hi), { width: 1, strokeDasharray: '4,4' }),
        hline('lo', '', SLATE, lo, 0, xAt(D[0], D[1], lo), { width: 1, strokeDasharray: '4,4' }),
      ],
      points: [
        drop(E, 'Q_e', 'e_e'),
        dot(P(xAt(D[0], D[1], hi), hi), '', 'top-right', { yLabel: 'e_2' }),
        dot(P(xAt(S[0], S[1], lo), lo), '', 'top-right', { yLabel: 'e_3' }),
      ],
      labels: [
        text('eq1', 80, 52, 'equilibrium'), text('eq2', 80, 46.5, 'exchange rate'),
        text('ed', 50, 16, 'excess demand for $'),
      ],
      arrows: [
        span('es', P(xAt(D[0], D[1], hi + 4), hi + 4), P(xAt(S[0], S[1], hi + 4), hi + 4), 'excess supply of $'),
        span('ed', P(xAt(S[0], S[1], lo - 5), lo - 5), P(xAt(D[0], D[1], lo - 5), lo - 5)),
        arrow('eq', P(70, E.y), P(E.x + 3.5, E.y)),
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
      points: [drop(e1, 'Q_1', 'e_1'), drop(e2, 'Q_2', 'e_2')],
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
const fixedRateDemand: DiagramTemplate = (() => {
  const D1 = [P(20, 80), P(90, 10)] as const, D2 = [P(5, 75), P(72, 8)] as const, S = [P(10, 10), P(85, 85)] as const;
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
      summary: 'A fall in demand for the euro (D_1 to D_2) would push the exchange rate down to e_2 at C. To hold it at the fixed rate, the central bank uses its foreign currency reserves to buy the excess euros AB, shifting demand back to D_1.',
      x: 'Quantity of €', y: '$ per €',
      curves: [line('d1', 'D_1', RED, D1[0], D1[1]), line('d2', 'D_2', RED, D2[0], D2[1]), line('s', 'S', BLUE, S[0], S[1])],
      points: [drop(A, undefined, 'e_{fixed}', 'A'), dot(B, 'B', 'top-left'), drop(C, undefined, 'e_2', 'C', { labelPosition: 'bottom-right' })],
      labels: [
        text('n1', 28, 95, '1: demand for € falls', { fontSize: 13, color: SLATE }),
        text('n2', 28, 89.5, '2: central bank buys €', { fontSize: 13, color: SLATE }),
      ],
      arrows: [
        shift('fall', P(xAt(D1[0], D1[1], 30), 30), P(xAt(D2[0], D2[1], 30), 30), 0.15, { label: '1' }),
        shift('buy', P(xAt(D2[0], D2[1], 18), 18), P(xAt(D1[0], D1[1], 18), 18), 0.15, { label: '2' }),
      ],
    }),
  };
})();

// Tragakes Fig 16.4b
const fixedRateSupply: DiagramTemplate = (() => {
  const D1 = [P(20, 80), P(90, 10)] as const, D2 = [P(5, 75), P(72, 8)] as const;
  const S1 = [P(10, 10), P(85, 85)] as const, S2 = [P(5, 25), P(65, 85)] as const;
  const A = cross(D1[0], D1[1], S1[0], S1[1]);
  const B = cross(D2[0], D2[1], S2[0], S2[1]);
  return {
    id: 'global-fixed-rate-supply-reduced',
    name: 'Fixed exchange rate: supply of currency cut',
    description: 'After demand for the currency falls, cutting imports reduces the supply of the currency so the fixed rate holds.',
    unit: 'global',
    topic: 'Exchange rates',
    keywords: ['fixed exchange rate', 'import controls', 'supply of currency', 'reduce imports', 'contractionary policy', 'protectionism'],
    data: diagram({
      title: 'Maintaining a fixed exchange rate: reducing supply',
      summary: 'Demand for the euro falls from D_1 to D_2. If imports are reduced (by import controls or contractionary policies), fewer euros are supplied, so supply shifts from S_1 to S_2 and the new equilibrium B stays at the fixed rate.',
      x: 'Quantity of €', y: '$ per €',
      curves: [
        line('d1', 'D_1', RED, D1[0], D1[1]), line('d2', 'D_2', RED, D2[0], D2[1]),
        line('s1', 'S_1', BLUE, S1[0], S1[1]), line('s2', 'S_2', BLUE, S2[0], S2[1]),
      ],
      points: [drop(A, undefined, 'e_{fixed}', 'A'), dot(B, 'B', 'top-left')],
      labels: [
        text('n1', 30, 95, '1: demand for € falls', { fontSize: 13, color: SLATE }),
        text('n2', 30, 89.5, '2: imports cut, so supply of € falls', { fontSize: 13, color: SLATE }),
      ],
      arrows: [
        shift('fall', P(xAt(D1[0], D1[1], 22), 22), P(xAt(D2[0], D2[1], 22), 22), 0.15, { label: '1' }),
        shift('cut', P(xAt(S1[0], S1[1], 72), 72), P(xAt(S2[0], S2[1], 72), 72), 0.15, { label: '2' }),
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
      x: 'Quantity of €', y: '$ per €',
      curves: [
        line('s', 'S', BLUE, S[0], S[1]),
        line('d1', 'D_1', RED, D1[0], D1[1]), line('d2', 'D_2', RED, D2[0], D2[1]), line('d3', 'D_3', RED, D3[0], D3[1]),
      ],
      points: [drop(e3, undefined, '2.10'), drop(e1, undefined, '2.00'), drop(e2, undefined, '1.90')],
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
      summary: 'When exports rise, demand for dollars shifts from D_1 to D_2. At the old rate e_1 there is a current account surplus (AB). In a floating system the dollar appreciates to e_2 at C, which reduces the surplus.',
      x: FX_X, y: FX_Y,
      curves: [
        line('d1', 'D_1', RED, D1[0], D1[1]), line('d2', 'D_2', RED, D2[0], D2[1]), line('s', 'S', BLUE, S[0], S[1]),
        hline('ab', '', SLATE, A.y, A.x, B.x, { width: 1, strokeDasharray: '4,4' }),
      ],
      points: [drop(A, 'Q_1', 'e_1', 'A', { labelPosition: 'top-left' }), dot(B, 'B', 'top-right'), drop(C, 'Q_2', 'e_2', 'C', { labelPosition: 'right' })],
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
      summary: 'When imports rise, the supply of euros shifts from S_1 to S_2. At the old rate e_1 there is a current account deficit (DE). In a floating system the euro depreciates to e_2 at F, which reduces the deficit.',
      x: 'Quantity of €', y: '$ per €',
      curves: [
        line('d', 'D', RED, D[0], D[1]), line('s1', 'S_1', BLUE, S1[0], S1[1]), line('s2', 'S_2', BLUE, S2[0], S2[1]),
        hline('de', '', SLATE, Dp.y, Dp.x, E.x, { width: 1, strokeDasharray: '4,4' }),
      ],
      points: [drop(Dp, 'Q_1', 'e_1', 'D', { labelPosition: 'top' }), dot(E, 'E', 'right'), drop(F, 'Q_2', 'e_2', 'F', { labelPosition: 'top' })],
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
      x: 'Time', y: 'Trade balance', yRange: [-50, 50],
      curves: [
        hline('zero', 'X = M', SLATE, 0, 0, 100, { width: 1.5, labelPosition: 'start' }),
        spline('j', 'J', VIOLET, knots),
      ],
      points: [drop(P(t1, start), 't_1')],
      labels: [
        text('surplus', 13, 22, 'trade surplus (X > M)', { fontSize: 13, color: SLATE }),
        text('deficit', 13, -30, 'trade deficit (X < M)', { fontSize: 13, color: SLATE }),
        text('dep', 32, -46, 'depreciation / devaluation', { fontSize: 13, color: SLATE }),
      ],
      arrows: [arrow('up', P(3, 3), P(3, 16), { color: SLATE }), arrow('down', P(3, -3), P(3, -12), { color: SLATE })],
    }),
  };
}

const jCurveBalanced = jCurve(
  'global-j-curve',
  'J-curve',
  'J-curve effect',
  'After a depreciation the trade balance first worsens, then improves once demand for exports and imports becomes more elastic.',
  'At t_1 the currency depreciates. In the short run import and export volumes barely change, so the trade balance (X - M) worsens. Over time, as demand becomes more price elastic (Marshall-Lerner condition), it improves and moves into surplus.',
  0,
);

const jCurveDeficit: DiagramTemplate = jCurve(
  'global-j-curve-from-deficit',
  'J-curve from a trade deficit',
  'J-curve effect starting from a deficit',
  'Starting from a trade deficit, a depreciation first deepens the deficit before the trade balance improves.',
  'The country has a trade deficit when its currency depreciates at t_1. The deficit first gets worse, because import and export volumes respond slowly, then the trade balance improves and eventually turns into a surplus.',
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
      arrows: [
        arrow('ab', lerp(A, B, 0.15), lerp(A, B, 0.85), { bend: 0.25 }),
        shift('up', ell(a1, b1, 82), ell(a2, b2, 82), 0.2),
        shift('right', ell(a1, b1, 8), ell(a2, b2, 8), 0.2),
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
];
