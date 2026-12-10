// Market failure II: positive production and consumption externalities, then
// common pool resources and sustainability.
import type { DiagramTemplate } from '../types';
import {
  COL, FILL, P, area, arw, clipX, diagram, dot, line, lineAB, meet, micro, moved, onX, spline, txt, vTax, vert, xAt, yAt,
} from './kit';

// Production: D = MPB = MSB, S = MPC, MSC = MPC - external benefit (parallel, below).
const D = lineAB(90, -0.85, 5, 88);
const MPC = clipX(lineAB(32, 0.7, 0, 100), 0, 78);
const MSC = lineAB(10, 0.7, 5, 74);
const Em = meet(D, MPC);
const Eopt = meet(D, MSC);

const prodCurves = (mscLabel = 'MSC', mpcLabel = 'S = MPC') => [
  line('demand', 'D = MPB = MSB', COL.demand, D),
  line('mpc', mpcLabel, COL.supply, MPC),
  line('msc', mscLabel, COL.social, MSC),
];

const prodPoints = () => [
  dot(Em, '', { xl: 'Q_m', yl: 'P_m' }),
  dot(Eopt, '', { xl: 'Q_opt', yl: 'P_opt' }),
];

/** Curly brace between MPC and MSC to the right of Q_opt, labelled on its right. */
const prodBenefit = (label = 'external\nbenefits', x = 60) => vTax(MPC, MSC, x, label, 'external-benefit', true);

/** Downward shift arrow from MPC towards MSC. */
const prodShift = (x = 55) => arw('shift', P(x, yAt(MPC, x) - 2.5), P(x, yAt(MSC, x) + 2.5));

// Tragakes Fig 6.1
const posProduction = diagram({
  title: 'Positive production externality',
  summary: 'Production creates external benefits for third parties (e.g. worker training), so MSC lies below MPC; the market produces Q_m, less than the social optimum Q_opt where MSB = MSC.',
  curves: prodCurves(),
  annotatedPoints: prodPoints(),
  arrows: [prodBenefit()],
});

// Tragakes Fig 6.2a
const posProductionWelfare = diagram({
  title: 'Positive production externality: welfare loss',
  summary: 'Underproduction from Q_opt to Q_m loses units whose marginal social benefit exceeds their marginal social cost; the shaded triangle is the welfare loss.',
  curves: prodCurves(),
  shadedRegions: [area('loss', '', FILL.loss, [Em, Eopt, onX(MSC, Em.x)])],
  annotatedPoints: prodPoints(),
  textLabels: [txt('loss-label', 69, 44, 'welfare loss')],
  arrows: [prodBenefit(), arw('to-loss', P(63, 44.5), P(46, 47))],
});

// Tragakes Fig 6.2b (HL calculation)
const posProductionCalc = (() => {
  // D through (60, 6) and (90, 5); MPC through (0, 4) and (60, 6); MSC through (0, 2) and (90, 5); x = 0.6Q, y = 8P
  const Dc = clipX([P(36, 48), P(54, 40)], 0, 88);
  const Sc = clipX([P(0, 32), P(36, 48)], 0, 80);
  const Mc = clipX([P(0, 16), P(54, 40)], 0, 86);
  const Ea = meet(Dc, Sc);
  const Eb = meet(Dc, Mc);
  return diagram({
    title: 'Positive production externality: calculating welfare loss',
    summary: 'The market produces 60 units at $6 while the optimum is 90 units at $5; welfare loss = 1/2 x (90 - 60) x (6 - 4) = $30.',
    yLabel: 'Price ($)',
    xLabel: 'Quantity (units)',
    curves: [line('demand', 'D = MPB = MSB', COL.demand, Dc), line('mpc', 'S = MPC', COL.supply, Sc), line('msc', 'MSC', COL.social, Mc)],
    shadedRegions: [area('loss', '', FILL.loss, [Ea, Eb, onX(Mc, Ea.x)])],
    annotatedPoints: [
      dot(Ea, '', { xl: '60\nQ_m', yl: '6' }),
      dot(Eb, '', { xl: '90\nQ_opt', yl: '5' }),
      dot(onX(Mc, Ea.x), '', { yl: '4' }),
    ],
    textLabels: [txt('loss-label', 68, 41, 'welfare loss')],
    arrows: [arw('to-loss', P(62.5, 41), P(42, 40))],
  });
})();

// Tragakes Fig 6.3a
const posProductionProvision = diagram({
  title: 'Correcting a positive production externality: government provision',
  summary: 'Direct government provision (or support such as training) lowers the cost of supply, shifting MPC down towards MSC and raising output from Q_m to the social optimum Q_opt.',
  curves: prodCurves(),
  annotatedPoints: prodPoints(),
  arrows: [prodShift(), prodBenefit('spillover\nbenefit')],
});

// Tragakes Fig 6.3b
const posProductionSubsidy = diagram({
  title: 'Correcting a positive production externality: subsidy',
  summary: 'A subsidy per unit equal to the external (spillover) benefit shifts supply from MPC down to MPC - subsidy = MSC, so the market produces the social optimum Q_opt.',
  curves: prodCurves('MSC = MPC - subsidy'),
  annotatedPoints: prodPoints(),
  arrows: [prodShift(), prodBenefit('subsidy')],
});

// Consumption: S = MPC = MSC, D = MPB, MSB = MPB + external benefit (parallel, above).
const S = lineAB(10, 0.8, 5, 86);
const MPB = lineAB(70, -0.7, 0, 84);
const MSB = lineAB(92, -0.7, 0, 90);
const Cm = meet(MPB, S);
const Copt = meet(MSB, S);

const consCurves = () => [
  line('supply', 'S = MPC = MSC', COL.supply, S),
  line('mpb', 'D = MPB', COL.demand, MPB),
  line('msb', 'MSB', COL.social, MSB),
];

const consPoints = () => [
  dot(Cm, '', { xl: 'Q_m', yl: 'P_m' }),
  dot(Copt, '', { xl: 'Q_opt', yl: 'P_opt' }),
];

/** Curly brace between MSB and MPB to the right of Q_opt. */
const consBenefit = (x = 70) => vTax(MSB, MPB, x, 'external\nbenefit', 'external-benefit', true);

// Tragakes Fig 6.4
const posConsumption = diagram({
  title: 'Positive consumption externality',
  summary: 'Consumption creates external benefits for third parties (e.g. vaccinations, education), so MSB lies above MPB; the market consumes Q_m, less than the social optimum Q_opt.',
  curves: consCurves(),
  annotatedPoints: consPoints(),
  arrows: [consBenefit()],
});

// Tragakes Fig 6.5a
const posConsumptionWelfare = diagram({
  title: 'Positive consumption externality: welfare loss',
  summary: 'Underconsumption from Q_opt to Q_m loses units whose marginal social benefit exceeds their marginal social cost; the shaded triangle is the welfare loss.',
  curves: consCurves(),
  shadedRegions: [area('loss', '', FILL.loss, [Cm, onX(MSB, Cm.x), Copt])],
  annotatedPoints: consPoints(),
  textLabels: [txt('loss-label', 36, 82, 'welfare loss')],
  arrows: [consBenefit(), arw('to-loss', P(37.5, 79), P(44.5, 56))],
});

// Tragakes Fig 6.5b (HL calculation)
const posConsumptionCalc = (() => {
  // MSB through (0, 8) and (90, 5); MPB through (0, 6) and (60, 4); S through (0, 2) and (90, 5); x = 0.6Q, y = 8P
  const MSBc = clipX([P(0, 64), P(54, 40)], 0, 86);
  const MPBc = clipX([P(0, 48), P(36, 32)], 0, 80);
  const Sc = clipX([P(0, 16), P(54, 40)], 0, 84);
  const Ea = meet(MPBc, Sc);
  const Eb = meet(MSBc, Sc);
  return diagram({
    title: 'Positive consumption externality: calculating welfare loss',
    summary: 'The market consumes 60 units at $4 while the optimum is 90 units at $5; welfare loss = 1/2 x (90 - 60) x (6 - 4) = $30.',
    yLabel: 'Price ($)',
    xLabel: 'Quantity (units)',
    curves: [line('supply', 'S = MPC = MSC', COL.supply, Sc), line('msb', 'MSB', COL.social, MSBc), line('mpb', 'D = MPB', COL.demand, MPBc)],
    shadedRegions: [area('loss', '', FILL.loss, [Ea, onX(MSBc, Ea.x), Eb])],
    annotatedPoints: [
      dot(Ea, '', { xl: '60\nQ_m', yl: '4' }),
      dot(Eb, '', { xl: '90\nQ_opt', yl: '5' }),
      dot(onX(MSBc, Ea.x), '', { yl: '6' }),
    ],
    textLabels: [txt('loss-label', 68, 40, 'welfare loss')],
    arrows: [arw('to-loss', P(62.5, 40), P(42, 40))],
  });
})();

// Tragakes Fig 6.6a
const posConsumptionAdvertising = diagram({
  title: 'Correcting a positive consumption externality: legislation or advertising',
  summary: 'Legislation (e.g. compulsory schooling) or positive advertising raises demand from D_1 = MPB towards D_2 = MSB, increasing consumption from Q_m to Q_opt.',
  curves: [
    line('supply', 'S = MPC = MSC', COL.supply, S),
    line('mpb', 'D_1 = MPB', COL.demand, MPB),
    line('msb', 'D_2 = MSB', COL.social, MSB),
  ],
  annotatedPoints: consPoints(),
  // The shift arrow sits left of Q_m, clear of the external benefit brace.
  arrows: [arw('shift', P(20, yAt(MPB, 20) + 2.5), P(20, yAt(MSB, 20) - 2.5)), consBenefit()],
});

// Tragakes Fig 6.6b
const posConsumptionProvision = (() => {
  // Shift S right just far enough that it meets MPB at Q_opt.
  const pc = yAt(MPB, Copt.x);
  const Sgov = clipX(moved(S, Copt.x - xAt(S, pc)), 30, 72);
  const Ec = meet(MPB, Sgov);
  return diagram({
    title: 'Correcting a positive consumption externality: government provision',
    summary: 'Direct government provision (e.g. free or low-cost vaccinations) shifts supply right to S + government provision, lowering the price to P_c so that consumers along MPB buy Q_opt.',
    curves: [...consCurves(), line('supply-gov', 'S + government\nprovision', COL.supply, Sgov)],
    annotatedPoints: [
      dot(Cm, '', { xl: 'Q_m', yl: 'P_m' }),
      dot(Copt, '', { xl: 'Q_opt' }),
      dot(Ec, '', { yl: 'P_c' }),
    ],
    arrows: [arw('shift', P(xAt(S, 36) + 2, 36), P(xAt(Sgov, 36) - 2, 36))],
  });
})();

// Tragakes Fig 6.6c
const posConsumptionSubsidy = (() => {
  const sub = yAt(S, Copt.x) - yAt(MPB, Copt.x);
  const Ssub = clipX(moved(S, 0, -sub), 25, 76);
  const Ec = meet(MPB, Ssub);
  return diagram({
    title: 'Correcting a positive consumption externality: subsidy',
    summary: 'A subsidy equal to the external benefit shifts supply down to MPC - subsidy; consumers pay the lower price P_c and consumption rises to the social optimum Q_opt.',
    curves: [...consCurves(), line('supply-sub', 'MPC - subsidy', COL.supply, Ssub)],
    annotatedPoints: [
      dot(Cm, '', { xl: 'Q_m', yl: 'P_m' }),
      dot(Ec, '', { xl: 'Q_opt', yl: 'P_c' }),
    ],
    arrows: [
      arw('shift', P(66, yAt(S, 66) - 2.5), P(66, yAt(Ssub, 66) + 2.5)),
      // Labelled on its left, between S and D, clear of MSB and the shift arrow.
      { ...vTax(S, Ssub, Ec.x, 'subsidy', 'subsidy', true), labelSide: 'right' as const },
    ],
  });
})();

// Tragakes Fig 5.1b
const commonPool = (() => {
  const pts = [P(0, 0), P(15, 20), P(30, 40), P(45, 51), P(60, 55), P(72, 51.5), P(84, 41)];
  const divider = (id: string, x: number) => vert(id, '', COL.neutral, x, 0, 94, { width: 1, strokeDasharray: '4,4' });
  return diagram({
    title: 'Sustainable and unsustainable use of a common pool resource',
    summary: 'As more users exploit an open access resource, the yield first rises in proportion, then by less (still sustainable), and beyond the maximum sustainable yield it falls absolutely: the resource is being overused.',
    xLabel: 'Number of users of the resource',
    yLabel: 'Yield of the resource',
    curves: [spline('yield', 'yield', COL.supply, pts), divider('divider-1', 30), divider('divider-2', 60)],
    annotatedPoints: [
      // The label goes above the peak: on the x axis it would run into the axis title.
      dot(P(60, 55), 'maximum sustainable yield', { pos: 'top', lines: false }),
    ],
    textLabels: [
      txt('constant', 15, 84, 'constant\naverage yield'),
      txt('decreasing', 45, 84, 'decreasing\naverage yield'),
      txt('absolute', 77, 84, 'absolutely\ndecreasing yield'),
      txt('sustainable', 45, 28, 'sustainable\nresource use'),
      txt('unsustainable', 77, 28, 'unsustainable\nresource use'),
    ],
  });
})();

const pos = { topic: 'Positive externalities' } as const;

export const POSITIVE_EXTERNALITY_TEMPLATES: DiagramTemplate[] = [
  micro({ id: 'micro-positive-production-externality', name: 'Positive production externality', description: 'MSC below MPC so the market underproduces compared with the social optimum.', ...pos, keywords: ['positive externality', 'production', 'external benefit', 'spillover benefit', 'msc', 'mpc', 'underproduction', 'training', 'research', 'market failure'], data: posProduction }),
  micro({ id: 'micro-positive-production-externality-welfare', name: 'Positive production externality: welfare loss', description: 'The welfare loss triangle from underproduction with a positive production externality.', ...pos, keywords: ['positive externality', 'production', 'welfare loss', 'deadweight loss', 'dwl', 'underproduction'], data: posProductionWelfare }),
  micro({ id: 'micro-positive-production-externality-calculation', name: 'Positive production externality: calculation', description: 'A positive production externality with values on the axes for calculating the welfare loss.', ...pos, hl: true, keywords: ['positive externality', 'calculation', 'welfare loss', 'deadweight loss', 'dwl', 'production'], data: posProductionCalc }),
  micro({ id: 'micro-positive-production-externality-provision', name: 'Positive production externality: government provision', description: 'Government provision or support shifting MPC down towards MSC.', ...pos, keywords: ['government provision', 'positive externality', 'production', 'training', 'research and development'], data: posProductionProvision }),
  micro({ id: 'micro-positive-production-externality-subsidy', name: 'Positive production externality: subsidy', description: 'A subsidy equal to the external benefit shifting MPC down to MSC.', ...pos, keywords: ['subsidy', 'positive externality', 'production', 'spillover benefit', 'external benefit'], data: posProductionSubsidy }),
  micro({ id: 'micro-positive-consumption-externality', name: 'Positive consumption externality', description: 'MSB above MPB so the market underconsumes compared with the social optimum.', ...pos, keywords: ['positive externality', 'consumption', 'merit good', 'education', 'vaccination', 'msb', 'mpb', 'underconsumption', 'external benefit'], data: posConsumption }),
  micro({ id: 'micro-positive-consumption-externality-welfare', name: 'Positive consumption externality: welfare loss', description: 'The welfare loss triangle from underconsumption with a positive consumption externality.', ...pos, keywords: ['positive externality', 'consumption', 'welfare loss', 'deadweight loss', 'dwl', 'merit good', 'underconsumption'], data: posConsumptionWelfare }),
  micro({ id: 'micro-positive-consumption-externality-calculation', name: 'Positive consumption externality: calculation', description: 'A positive consumption externality with values on the axes for calculating the welfare loss.', ...pos, hl: true, keywords: ['positive externality', 'calculation', 'welfare loss', 'deadweight loss', 'dwl', 'consumption'], data: posConsumptionCalc }),
  micro({ id: 'micro-positive-consumption-externality-advertising', name: 'Positive consumption externality: legislation or advertising', description: 'Legislation or advertising shifting demand from MPB towards MSB.', ...pos, keywords: ['advertising', 'legislation', 'positive externality', 'merit good', 'awareness', 'compulsory education'], data: posConsumptionAdvertising }),
  micro({ id: 'micro-positive-consumption-externality-provision', name: 'Positive consumption externality: government provision', description: 'Government provision shifting supply right so consumption reaches the social optimum at a lower price.', ...pos, keywords: ['government provision', 'positive externality', 'merit good', 'free provision', 'healthcare', 'vaccination'], data: posConsumptionProvision }),
  micro({ id: 'micro-positive-consumption-externality-subsidy', name: 'Positive consumption externality: subsidy', description: 'A subsidy equal to the external benefit lowering the price so consumption reaches the social optimum.', ...pos, keywords: ['subsidy', 'positive externality', 'merit good', 'consumption', 'external benefit'], data: posConsumptionSubsidy }),
  micro({ id: 'micro-common-pool-resource-yield', name: 'Common pool resource: sustainable yield', description: 'Yield from an open access resource rising, peaking at the maximum sustainable yield and then falling as overuse sets in.', topic: 'Common pool resources', keywords: ['common pool resources', 'common access resources', 'tragedy of the commons', 'sustainability', 'overfishing', 'maximum sustainable yield', 'open access', 'overuse'], data: commonPool }),
];
