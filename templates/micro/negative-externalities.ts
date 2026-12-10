// Market failure I: common pool resources and negative externalities.
import type { DiagramTemplate } from '../types';
import {
  COL, FILL, P, area, arw, clipX, diagram, dot, guide, line, lineAB, meet, micro, moved, onX, spline, txt, vTax, vert, xAt, yAt,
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
  dot(Eopt, '', { xl: 'Q_{opt}', yl: 'P_{opt}' }),
  dot(Em, '', { xl: 'Q_m', yl: 'P_m' }),
];

// Tragakes Fig 5.1b
const commonPool = (() => {
  const pts = [P(0, 0), P(15, 20), P(30, 40), P(45, 51), P(60, 55), P(72, 51.5), P(84, 41)];
  return diagram({
    title: 'Sustainable and unsustainable use of a common pool resource',
    summary: 'As more users exploit an open access resource, the yield first rises in proportion, then by less (still sustainable), and beyond the maximum sustainable yield it falls absolutely: the resource is being overused.',
    xLabel: 'Number of users of the resource',
    yLabel: 'Yield',
    curves: [
      spline('yield', 'yield', COL.supply, pts),
      guide('g1', P(30, 0), P(30, 90)),
      guide('g2', P(60, 0), P(60, 90)),
    ],
    annotatedPoints: [dot(P(60, 55), 'maximum sustainable yield', { pos: 'top' })],
    textLabels: [
      txt('c1', 15, 84, 'constant'), txt('c2', 15, 78, 'average yield'),
      txt('d1', 45, 84, 'decreasing'), txt('d2', 45, 78, 'average yield'),
      txt('a1', 76, 84, 'absolutely'), txt('a2', 76, 78, 'decreasing yield'),
      txt('s', 45, 30, 'sustainable'), txt('u', 76, 30, 'unsustainable'),
    ],
  });
})();

// Tragakes Fig 5.2
const noExternality = (() => {
  const S = lineAB(10, 0.7, 10, 86);
  const E = meet(D, S);
  return diagram({
    title: 'Allocative efficiency with no externalities',
    summary: 'With no externalities, MPB = MSB and MPC = MSC, so the free market produces Q_opt where MSB = MSC and allocative efficiency is achieved.',
    curves: [line('demand', 'D = MPB = MSB', COL.demand, D), line('supply', 'S = MPC = MSC', COL.supply, S)],
    annotatedPoints: [dot(E, '', { xl: 'Q_{opt}', yl: 'P_{opt}' })],
    textLabels: [txt('note', 70, 30, 'MSB = MSC: allocative efficiency')],
  });
})();

// Tragakes Fig 5.3
const negProduction = diagram({
  title: 'Negative production externality',
  summary: 'Production imposes an external cost on third parties, so MSC lies above MPC; the market produces Q_m where MPB = MPC, more than the social optimum Q_opt where MSB = MSC.',
  curves: productionCurves(),
  annotatedPoints: productionPoints(),
  arrows: [vTax(MPC, MSC, 62, 'external cost', 'wedge', true)],
});

// Tragakes Fig 5.4a
const negProductionWelfare = diagram({
  title: 'Negative production externality: welfare loss',
  summary: 'Overproduction from Q_opt to Q_m adds units whose marginal social cost exceeds their marginal social benefit; the shaded triangle is the welfare loss.',
  curves: productionCurves(),
  shadedRegions: [area('loss', '', FILL.loss, [Eopt, onX(MSC, Em.x), Em])],
  annotatedPoints: productionPoints(),
  arrows: [vTax(MPC, MSC, 62, 'external cost', 'wedge', true), arw('to-loss', P(70, 30), P(Em.x - 2, Em.y + 4), { label: 'welfare loss' })],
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
    shadedRegions: [area('loss', 'Welfare loss', FILL.loss, [Ea, onX(MSCc, Eb.x), Eb])],
    annotatedPoints: [
      dot(Ea, '', { xl: '70', yl: '5' }),
      dot(Eb, '', { xl: '100', yl: '4' }),
      dot(onX(MSCc, Eb.x), '', { yl: '6' }),
    ],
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
      dot(Eopt, '', { xl: 'Q_{opt}', yl: 'P_c = P_{opt}' }),
      dot(Em, '', { xl: 'Q_m', yl: 'P_m' }),
      dot(Pp, '', { yl: 'P_p' }),
    ],
    arrows: [vTax(MPC, MSC, 66, 'tax = external cost')],
  });
})();

// Tragakes Fig 5.5b
const carbonTax = (() => {
  const MSC2 = clipX(moved(MPC, 0, 11), 0, 82);
  const E2 = meet(D, MSC2);
  return diagram({
    title: 'Carbon tax on emissions',
    summary: 'A tax on emissions gives firms an incentive to switch to cleaner technologies, so the external cost per unit falls and MSC shifts down from MSC_1 to MSC_2, moving the optimum from Q_{opt1} to Q_{opt2}.',
    curves: [
      line('demand', 'D = MPB = MSB', COL.demand, D),
      line('mpc', 'S = MPC', COL.supply, MPC),
      line('msc-1', 'MSC_1 = MPC + tax', COL.social, MSC),
      line('msc-2', 'MSC_2', COL.social, MSC2),
    ],
    annotatedPoints: [
      dot(Eopt, '', { xl: 'Q_{opt1}' }),
      dot(E2, '', { xl: 'Q_{opt2}' }),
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
    curves: [vert('supply', 'S of permits', COL.supply, q, 0, 88), line('demand-1', 'D_1', COL.demand, D1), line('demand-2', 'D_2', COL.demand, D2)],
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
  dot(Copt, '', { xl: 'Q_{opt}', yl: 'P_{opt}' }),
  dot(Cm, '', { xl: 'Q_m', yl: 'P_m' }),
];

// Tragakes Fig 5.9
const negConsumption = diagram({
  title: 'Negative consumption externality',
  summary: 'Consumption imposes an external cost on third parties (e.g. smoking), so MSB lies below MPB; the market consumes Q_m, more than the social optimum Q_opt where MSB = MSC.',
  curves: consumptionCurves(),
  annotatedPoints: consumptionPoints(),
  arrows: [vTax(MPB, MSB, 62, 'external cost', 'wedge', true)],
});

// Tragakes Fig 5.10a
const negConsumptionWelfare = diagram({
  title: 'Negative consumption externality: welfare loss',
  summary: 'Overconsumption from Q_opt to Q_m adds units whose marginal social cost exceeds their marginal social benefit; the shaded triangle is the welfare loss.',
  curves: consumptionCurves(),
  shadedRegions: [area('loss', '', FILL.loss, [Copt, Cm, onX(MSB, Cm.x)])],
  annotatedPoints: consumptionPoints(),
  arrows: [vTax(MPB, MSB, 62, 'external cost', 'wedge', true), arw('to-loss', P(36, 72), P(Copt.x + 6, Copt.y + 4), { label: 'welfare loss' })],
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
    shadedRegions: [area('loss', 'Welfare loss', FILL.loss, [Ea, Eb, onX(MSBc, Eb.x)])],
    annotatedPoints: [
      dot(Ea, '', { xl: '70', yl: '5' }),
      dot(Eb, '', { xl: '100', yl: '6' }),
      dot(onX(MSBc, Eb.x), '', { yl: '4' }),
    ],
  });
})();

// Tragakes Fig 5.11a
const negConsumptionTax = (() => {
  const taxed = clipX(moved(S2, 0, 22), 0, 70);
  const Et = meet(MPB, taxed);
  return diagram({
    title: 'Correcting a negative consumption externality: indirect tax',
    summary: 'A tax equal to the external cost shifts supply up to MPC + tax; consumption falls to Q_opt, consumers pay P_c and producers keep P_p.',
    curves: [...consumptionCurves(), line('taxed', 'MPC + tax', COL.supply, taxed, { strokeDasharray: '6,4' })],
    annotatedPoints: [
      dot(Et, '', { xl: 'Q_{opt}', yl: 'P_c' }),
      dot(Cm, '', { xl: 'Q_m', yl: 'P_m' }),
      dot(Copt, '', { yl: 'P_p' }),
    ],
    arrows: [vTax(S2, taxed, 52, 'tax = external cost')],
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
  arrows: [arw('shift-1', P(xAt(MPB, 70) - 2, 70), P(xAt(MSB, 70) + 2, 70)), arw('shift-2', P(xAt(MPB, 28) - 2, 28), P(xAt(MSB, 28) + 2, 28))],
});

export const NEGATIVE_EXTERNALITY_TEMPLATES: DiagramTemplate[] = [
  micro({ id: 'micro-common-pool-resource-yield', name: 'Common pool resource: sustainable yield', description: 'Yield from an open access resource rising, peaking at the maximum sustainable yield and then falling as overuse sets in.', topic: 'Market failure', keywords: ['common pool resources', 'tragedy of the commons', 'sustainability', 'overfishing', 'maximum sustainable yield'], data: commonPool }),
  micro({ id: 'micro-allocative-efficiency-no-externality', name: 'Allocative efficiency (no externalities)', description: 'A free market with no externalities producing where MSB = MSC.', topic: 'Market failure', keywords: ['allocative efficiency', 'MSB = MSC', 'social optimum', 'no externalities'], data: noExternality }),
  micro({ id: 'micro-negative-production-externality', name: 'Negative production externality', description: 'MSC above MPC so the market overproduces compared with the social optimum.', topic: 'Market failure', keywords: ['negative externality', 'production', 'pollution', 'MSC', 'MPC', 'external cost', 'overproduction'], data: negProduction }),
  micro({ id: 'micro-negative-production-externality-welfare', name: 'Negative production externality: welfare loss', description: 'The welfare loss triangle from overproduction with a negative production externality.', topic: 'Market failure', keywords: ['negative externality', 'production', 'welfare loss', 'deadweight loss', 'pollution'], data: negProductionWelfare }),
  micro({ id: 'micro-negative-production-externality-calculation', name: 'Negative production externality: calculation', description: 'A negative production externality with values on the axes for calculating the welfare loss.', topic: 'Market failure', hl: true, keywords: ['negative externality', 'calculation', 'welfare loss', 'production'], data: negProductionCalc }),
  micro({ id: 'micro-negative-production-externality-tax', name: 'Negative production externality: indirect tax', description: 'A tax equal to the external cost shifting MPC up to MSC to reach the social optimum.', topic: 'Market failure', keywords: ['Pigouvian tax', 'indirect tax', 'negative externality', 'pollution tax', 'internalise'], data: negProductionTax }),
  micro({ id: 'micro-carbon-tax', name: 'Carbon tax on emissions', description: 'A tax on emissions encouraging cleaner production, shifting MSC down and raising the optimal quantity.', topic: 'Market failure', keywords: ['carbon tax', 'emissions', 'negative externality', 'climate change', 'MSC'], data: carbonTax }),
  micro({ id: 'micro-tradable-permits', name: 'Tradable permits (cap and trade)', description: 'A fixed supply of pollution permits with demand rising and pushing up the permit price.', topic: 'Market failure', keywords: ['tradable permits', 'cap and trade', 'emissions trading', 'pollution permits', 'carbon'], data: permits }),
  micro({ id: 'micro-negative-production-externality-regulation', name: 'Negative production externality: regulation', description: 'Regulations raising firms\' costs so MPC shifts up towards MSC.', topic: 'Market failure', keywords: ['regulation', 'negative externality', 'pollution', 'emission standards', 'command and control'], data: negProductionRegulation }),
  micro({ id: 'micro-negative-consumption-externality', name: 'Negative consumption externality', description: 'MSB below MPB so the market overconsumes compared with the social optimum.', topic: 'Market failure', keywords: ['negative externality', 'consumption', 'demerit good', 'smoking', 'MSB', 'MPB', 'overconsumption'], data: negConsumption }),
  micro({ id: 'micro-negative-consumption-externality-welfare', name: 'Negative consumption externality: welfare loss', description: 'The welfare loss triangle from overconsumption with a negative consumption externality.', topic: 'Market failure', keywords: ['negative externality', 'consumption', 'welfare loss', 'deadweight loss', 'demerit good'], data: negConsumptionWelfare }),
  micro({ id: 'micro-negative-consumption-externality-calculation', name: 'Negative consumption externality: calculation', description: 'A negative consumption externality with values on the axes for calculating the welfare loss.', topic: 'Market failure', hl: true, keywords: ['negative externality', 'calculation', 'welfare loss', 'consumption'], data: negConsumptionCalc }),
  micro({ id: 'micro-negative-consumption-externality-tax', name: 'Negative consumption externality: indirect tax', description: 'A tax equal to the external cost reducing consumption to the social optimum.', topic: 'Market failure', keywords: ['indirect tax', 'sin tax', 'negative externality', 'consumption', 'demerit good'], data: negConsumptionTax }),
  micro({ id: 'micro-negative-consumption-externality-regulation', name: 'Negative consumption externality: regulation and advertising', description: 'Regulation and negative advertising shifting demand from MPB towards MSB.', topic: 'Market failure', keywords: ['regulation', 'advertising', 'awareness', 'negative externality', 'consumption', 'smoking ban'], data: negConsumptionRegulation }),
];
