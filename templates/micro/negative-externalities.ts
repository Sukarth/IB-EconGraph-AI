// Market failure I: negative production and consumption externalities, and the
// market-based and regulatory responses to them.
import type { DiagramTemplate } from '../types';
import {
  COL, FILL, P, area, arw, clipX, diagram, dot, line, lineAB, meet, micro, moved, onX, txt, vTax, vert, xAt, yAt,
} from './kit';
import type { Line } from './kit';

// Shared geometry: D = MPB = MSB, S = MPC, MSC = MPC + external cost (parallel).
const D = lineAB(90, -0.85, 5, 88);
const MPC = lineAB(10, 0.7, 5, 86);
const EXT = 22;
const MSC = clipX(moved(MPC, 0, EXT), 0, 78);
const Em = meet(D, MPC);
const Eopt = meet(D, MSC);

const productionCurves = (mscLabel = 'MSC') => [
  line('demand', 'D = MPB = MSB', COL.demand, D),
  line('mpc', 'S = MPC', COL.supply, MPC),
  line('msc', mscLabel, COL.social, MSC),
];

const productionPoints = () => [
  dot(Eopt, '', { xl: 'Q_opt', yl: 'P_opt' }),
  dot(Em, '', { xl: 'Q_m', yl: 'P_m' }),
];

/** Curly brace between MPC and MSC to the right of Q_m, labelled on its right. */
const externalCost = (x = 62, label = 'external\ncost') => vTax(MPC, MSC, x, label, 'external-cost', true);

// Tragakes Fig 5.2
const noExternality = (() => {
  const S = lineAB(10, 0.7, 10, 86);
  const E = meet(D, S);
  return diagram({
    title: 'Allocative efficiency with no externalities',
    summary: 'With no externalities, MPB = MSB and MPC = MSC, so the free market produces Q_opt where MSB = MSC and allocative efficiency is achieved.',
    curves: [line('demand', 'D = MPB = MSB', COL.demand, D), line('supply', 'S = MPC = MSC', COL.supply, S)],
    annotatedPoints: [dot(E, '', { xl: 'Q_opt', yl: 'P_opt' })],
    textLabels: [txt('note', 30, 11,'MSB = MSC:\nallocative efficiency\nis achieved')],
  });
})();

// Tragakes Fig 5.3
const negProduction = diagram({
  title: 'Negative production externality',
  summary: 'Production imposes an external cost on third parties, so MSC lies above MPC; the market produces Q_m where MPB = MPC, more than the social optimum Q_opt where MSB = MSC.',
  curves: productionCurves(),
  annotatedPoints: productionPoints(),
  arrows: [externalCost()],
});

// Tragakes Fig 5.4a
const negProductionWelfare = diagram({
  title: 'Negative production externality: welfare loss',
  summary: 'Overproduction from Q_opt to Q_m adds units whose marginal social cost exceeds their marginal social benefit; the shaded triangle is the welfare loss.',
  curves: productionCurves(),
  shadedRegions: [area('loss', '', FILL.loss, [Eopt, onX(MSC, Em.x), Em])],
  annotatedPoints: productionPoints(),
  textLabels: [txt('loss-label', 76, 44, 'welfare loss')],
  arrows: [externalCost(), arw('to-loss', P(70, 45), P(Em.x - 1.5, Em.y + 4.5))],
});

// Tragakes Fig 5.4b (HL calculation)
const negProductionCalc = (() => {
  // D through (70, 5) and (100, 4), MPC: P = 1 + 0.03Q, MSC through (70, 5) and (100, 6); drawn with x = 0.6Q, y = 10P
  const Dc = clipX([P(42, 50), P(60, 40)], 0, 88);
  const Sc = clipX([P(0, 10), P(60, 40)], 0, 88);
  const Mc: Line = [P(42, 50), P(60, 60)];
  const MSCc = clipX(Mc, 0, 84);
  const Ea = meet(Dc, MSCc);
  const Eb = meet(Dc, Sc);
  return diagram({
    title: 'Negative production externality: calculating welfare loss',
    summary: 'The market produces 100 units at $4 while the optimum is 70 units at $5; welfare loss = 1/2 x (100 - 70) x (6 - 4) = $30.',
    yLabel: 'Price ($)',
    xLabel: 'Quantity (units)',
    curves: [line('demand', 'D = MPB = MSB', COL.demand, Dc), line('mpc', 'S = MPC', COL.supply, Sc), line('msc', 'MSC', COL.social, MSCc)],
    shadedRegions: [area('loss', '', FILL.loss, [Ea, onX(MSCc, Eb.x), Eb])],
    annotatedPoints: [
      dot(Ea, '', { xl: '70\nQ_opt', yl: '5' }),
      dot(Eb, '', { xl: '100\nQ_m', yl: '4' }),
      dot(onX(MSCc, Eb.x), '', { yl: '6' }),
    ],
    textLabels: [txt('loss-label', 72, 50, 'welfare loss')],
    arrows: [arw('to-loss', P(66.5, 50.5), P(56.5, 50))],
  });
})();

// Tragakes Fig 5.5a
const negProductionTax = (() => {
  const Pp = onX(MPC, Eopt.x);
  return diagram({
    title: 'Correcting a negative production externality: indirect tax',
    summary: 'A tax per unit equal to the external cost shifts supply up from MPC to MPC + tax = MSC, cutting output to the social optimum Q_opt; consumers pay P_c = P_opt and producers keep P_p.',
    curves: productionCurves('MSC = MPC + tax'),
    annotatedPoints: [
      dot(Eopt, '', { xl: 'Q_opt', yl: 'P_c =\nP_opt' }),
      dot(Em, '', { xl: 'Q_m', yl: 'P_m' }),
      dot(Pp, '', { yl: 'P_p' }),
    ],
    arrows: [externalCost(60, 'tax =\nexternal\ncost')],
  });
})();

// Tragakes Fig 5.5b
const carbonTax = (() => {
  const MSC2 = clipX(moved(MPC, 0, 11), 0, 82);
  const E2 = meet(D, MSC2);
  return diagram({
    title: 'Carbon tax on emissions',
    summary: 'A tax on emissions gives firms an incentive to switch to cleaner technologies, so the external cost per unit falls and MSC shifts down from MSC_1 to MSC_2, moving the optimum from Q_opt1 to Q_opt2.',
    curves: [
      line('demand', 'D = MPB = MSB', COL.demand, D),
      line('mpc', 'S = MPC', COL.supply, MPC),
      line('msc-1', 'MSC_1 = MPC + tax', COL.social, MSC),
      line('msc-2', 'MSC_2', COL.social, MSC2),
    ],
    annotatedPoints: [
      dot(Eopt, '', { xl: 'Q_opt1' }),
      dot(E2, '', { xl: 'Q_opt2' }),
      dot(Em, '', { xl: 'Q_m', yl: 'P_m' }),
    ],
    arrows: [arw('shift', P(62, yAt(MSC, 62) - 2), P(62, yAt(MSC2, 62) + 2))],
  });
})();

// Tragakes Fig 5.5c
const permits = (() => {
  const D1 = lineAB(75, -0.8, 10, 80);
  const D2 = clipX(moved(D1, 20), 28, 92);
  const q = 45;
  return diagram({
    title: 'Tradable permits (cap and trade)',
    summary: 'The government fixes the number of pollution permits (vertical supply at Q_1); if demand for permits rises from D_1 to D_2, the permit price rises from P_1 to P_2 while total emissions stay capped.',
    xLabel: 'Quantity of permits',
    yLabel: 'Price of permits',
    curves: [vert('supply', 'S of tradable permits', COL.supply, q, 0, 88), line('demand-1', 'D_1', COL.demand, D1), line('demand-2', 'D_2', COL.demand, D2)],
    annotatedPoints: [dot(onX(D1, q), '', { xl: 'Q_1', yl: 'P_1' }), dot(onX(D2, q), '', { yl: 'P_2' })],
    arrows: [arw('shift', P(xAt(D1, 30) + 2, 30), P(xAt(D2, 30) - 2, 30))],
  });
})();

// Tragakes Fig 5.7
const negProductionRegulation = diagram({
  title: 'Correcting a negative production externality: regulation',
  summary: 'Regulations such as emission limits or required clean technology raise firms\' costs, shifting MPC up towards MSC and reducing output towards the social optimum Q_opt.',
  curves: productionCurves(),
  annotatedPoints: productionPoints(),
  arrows: [arw('shift', P(66, yAt(MPC, 66) + 2), P(66, yAt(MSC, 66) - 2))],
});

// Consumption externality geometry: S = MPC = MSC, D = MPB, MSB = MPB - external cost.
const S2 = lineAB(10, 0.8, 5, 86);
const MPB = lineAB(92, -0.7, 0, 90);
const MSB = clipX(moved(MPB, 0, -22), 0, 84);
const Cm = meet(MPB, S2);
const Copt = meet(MSB, S2);

const consumptionCurves = () => [
  line('supply', 'S = MPC = MSC', COL.supply, S2),
  line('mpb', 'D = MPB', COL.demand, MPB),
  line('msb', 'MSB', COL.social, MSB),
];

const consumptionPoints = () => [
  dot(Copt, '', { xl: 'Q_opt', yl: 'P_opt' }),
  dot(Cm, '', { xl: 'Q_m', yl: 'P_m' }),
];

/** Curly brace between MPB and MSB to the right of Q_m. */
const consumptionCost = (x = 66) => vTax(MPB, MSB, x, 'external\ncost', 'external-cost', true);

// Tragakes Fig 5.9
const negConsumption = diagram({
  title: 'Negative consumption externality',
  summary: 'Consumption imposes an external cost on third parties (e.g. smoking), so MSB lies below MPB; the market consumes Q_m, more than the social optimum Q_opt where MSB = MSC.',
  curves: consumptionCurves(),
  annotatedPoints: consumptionPoints(),
  arrows: [consumptionCost()],
});

// Tragakes Fig 5.10a
const negConsumptionWelfare = diagram({
  title: 'Negative consumption externality: welfare loss',
  summary: 'Overconsumption from Q_opt to Q_m adds units whose marginal social cost exceeds their marginal social benefit; the shaded triangle is the welfare loss.',
  curves: consumptionCurves(),
  shadedRegions: [area('loss', '', FILL.loss, [Copt, Cm, onX(MSB, Cm.x)])],
  annotatedPoints: consumptionPoints(),
  textLabels: [txt('loss-label', 40, 80, 'welfare loss')],
  arrows: [consumptionCost(), arw('to-loss', P(42, 77), P(Copt.x + 9, Copt.y + 1.5))],
});

// Tragakes Fig 5.10b (HL calculation)
const negConsumptionCalc = (() => {
  // MPB from (0, 9) to (100, 6); MSB through (70, 5) and (100, 4); S through (70, 5) and (100, 6); x = 0.6Q, y = 10P
  const MPBc: Line = [P(0, 90), P(84, 90 - 0.5 * 84)];
  const MSBc = clipX([P(42, 50), P(60, 40)], 0, 84);
  const Sc = clipX([P(42, 50), P(60, 60)], 0, 84);
  const Ea = meet(MSBc, Sc);
  const Eb = meet(MPBc, Sc);
  return diagram({
    title: 'Negative consumption externality: calculating welfare loss',
    summary: 'The market consumes 100 units at $6 while the optimum is 70 units at $5; welfare loss = 1/2 x (100 - 70) x (6 - 4) = $30.',
    yLabel: 'Price ($)',
    xLabel: 'Quantity (units)',
    curves: [line('supply', 'S = MPC = MSC', COL.supply, Sc), line('mpb', 'D = MPB', COL.demand, MPBc), line('msb', 'MSB', COL.social, MSBc)],
    shadedRegions: [area('loss', '', FILL.loss, [Ea, Eb, onX(MSBc, Eb.x)])],
    annotatedPoints: [
      dot(Ea, '', { xl: '70\nQ_opt', yl: '5' }),
      dot(Eb, '', { xl: '100\nQ_m', yl: '6' }),
      dot(onX(MSBc, Eb.x), '', { yl: '4' }),
    ],
    textLabels: [txt('loss-label', 72, 46, 'welfare loss')],
    arrows: [arw('to-loss', P(66.5, 46.5), P(56.5, 49))],
  });
})();

// Tragakes Fig 5.11a
const negConsumptionTax = (() => {
  const taxed = clipX(moved(S2, 0, 22), 0, 70);
  const Et = meet(MPB, taxed);
  return diagram({
    title: 'Correcting a negative consumption externality: indirect tax',
    summary: 'A tax equal to the external cost shifts supply up to MPC + tax; consumption falls to Q_opt, consumers pay P_c and producers keep P_p.',
    curves: [...consumptionCurves(), line('taxed', 'MPC + tax', COL.supply, taxed)],
    annotatedPoints: [
      dot(Et, '', { xl: 'Q_opt', yl: 'P_c' }),
      dot(Cm, '', { xl: 'Q_m', yl: 'P_m' }),
      dot(Copt, '', { yl: 'P_p' }),
    ],
    arrows: [
      arw('shift', P(62, yAt(S2, 62) + 2), P(62, yAt(taxed, 62) - 2)),
      vTax(S2, taxed, 66, 'tax', 'tax', true),
    ],
  });
})();

// Tragakes Fig 5.11b
const negConsumptionRegulation = diagram({
  title: 'Correcting a negative consumption externality: regulation and advertising',
  summary: 'Regulations (e.g. smoking bans) and negative advertising reduce demand from D_1 = MPB towards D_2 = MSB, cutting consumption from Q_m to the social optimum Q_opt.',
  curves: [
    line('supply', 'S = MPC = MSC', COL.supply, S2),
    line('mpb', 'D_1 = MPB', COL.demand, MPB),
    line('msb', 'D_2 = MSB', COL.social, MSB),
  ],
  annotatedPoints: consumptionPoints(),
  arrows: [
    arw('shift', P(xAt(MPB, 34) - 2, 34), P(xAt(MSB, 34) + 2, 34)),
    vTax(MPB, MSB, 14, 'external\ncost', 'external-cost', true),
  ],
});

const neg = { topic: 'Negative externalities' } as const;

export const NEGATIVE_EXTERNALITY_TEMPLATES: DiagramTemplate[] = [
  micro({ id: 'micro-allocative-efficiency-no-externality', name: 'Allocative efficiency (no externalities)', description: 'A free market with no externalities producing where MSB = MSC.', ...neg, keywords: ['allocative efficiency', 'MSB = MSC', 'social optimum', 'no externalities', 'market failure', 'msb', 'msc'], data: noExternality }),
  micro({ id: 'micro-negative-production-externality', name: 'Negative production externality', description: 'MSC above MPC so the market overproduces compared with the social optimum.', ...neg, keywords: ['negative externality', 'production', 'pollution', 'msc', 'mpc', 'external cost', 'overproduction', 'market failure', 'spillover cost'], data: negProduction }),
  micro({ id: 'micro-negative-production-externality-welfare', name: 'Negative production externality: welfare loss', description: 'The welfare loss triangle from overproduction with a negative production externality.', ...neg, keywords: ['negative externality', 'production', 'welfare loss', 'deadweight loss', 'dwl', 'pollution', 'msc', 'overproduction'], data: negProductionWelfare }),
  micro({ id: 'micro-negative-production-externality-calculation', name: 'Negative production externality: calculation', description: 'A negative production externality with values on the axes for calculating the welfare loss.', ...neg, hl: true, keywords: ['negative externality', 'calculation', 'welfare loss', 'deadweight loss', 'dwl', 'production'], data: negProductionCalc }),
  micro({ id: 'micro-negative-production-externality-tax', name: 'Negative production externality: indirect tax', description: 'A tax equal to the external cost shifting MPC up to MSC to reach the social optimum.', ...neg, keywords: ['Pigouvian tax', 'indirect tax', 'negative externality', 'pollution tax', 'internalise', 'market-based policy'], data: negProductionTax }),
  micro({ id: 'micro-carbon-tax', name: 'Carbon tax on emissions', description: 'A tax on emissions encouraging cleaner production, shifting MSC down and raising the optimal quantity.', ...neg, keywords: ['carbon tax', 'emissions', 'negative externality', 'climate change', 'msc', 'sustainability', 'green technology'], data: carbonTax }),
  micro({ id: 'micro-tradable-permits', name: 'Tradable permits (cap and trade)', description: 'A fixed supply of pollution permits with demand rising and pushing up the permit price.', ...neg, keywords: ['tradable permits', 'cap and trade', 'emissions trading', 'pollution permits', 'carbon', 'market-based policy', 'sustainability'], data: permits }),
  micro({ id: 'micro-negative-production-externality-regulation', name: 'Negative production externality: regulation', description: 'Regulations raising firms\' costs so MPC shifts up towards MSC.', ...neg, keywords: ['regulation', 'negative externality', 'pollution', 'emission standards', 'command and control', 'legislation'], data: negProductionRegulation }),
  micro({ id: 'micro-negative-consumption-externality', name: 'Negative consumption externality', description: 'MSB below MPB so the market overconsumes compared with the social optimum.', ...neg, keywords: ['negative externality', 'consumption', 'demerit good', 'smoking', 'msb', 'mpb', 'overconsumption', 'external cost'], data: negConsumption }),
  micro({ id: 'micro-negative-consumption-externality-welfare', name: 'Negative consumption externality: welfare loss', description: 'The welfare loss triangle from overconsumption with a negative consumption externality.', ...neg, keywords: ['negative externality', 'consumption', 'welfare loss', 'deadweight loss', 'dwl', 'demerit good', 'overconsumption'], data: negConsumptionWelfare }),
  micro({ id: 'micro-negative-consumption-externality-calculation', name: 'Negative consumption externality: calculation', description: 'A negative consumption externality with values on the axes for calculating the welfare loss.', ...neg, hl: true, keywords: ['negative externality', 'calculation', 'welfare loss', 'deadweight loss', 'dwl', 'consumption'], data: negConsumptionCalc }),
  micro({ id: 'micro-negative-consumption-externality-tax', name: 'Negative consumption externality: indirect tax', description: 'A tax equal to the external cost reducing consumption to the social optimum.', ...neg, keywords: ['indirect tax', 'sin tax', 'excise tax', 'negative externality', 'consumption', 'demerit good', 'cigarettes'], data: negConsumptionTax }),
  micro({ id: 'micro-negative-consumption-externality-regulation', name: 'Negative consumption externality: regulation and advertising', description: 'Regulation and negative advertising shifting demand from MPB towards MSB.', ...neg, keywords: ['regulation', 'advertising', 'awareness', 'negative externality', 'consumption', 'smoking ban', 'demerit good'], data: negConsumptionRegulation }),
];
