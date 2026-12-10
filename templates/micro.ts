// Microeconomics diagram templates (syllabus unit 2): demand and supply,
// elasticities, government intervention, market failure and market power.
// The templates are defined in ./micro/*.ts and re-exported here as one list.
import type { DiagramTemplate } from './types';
import { DEMAND_SUPPLY_TEMPLATES } from './micro/demand-supply';
import { ELASTICITY_TEMPLATES } from './micro/elasticities';
import { GOVERNMENT_TEMPLATES } from './micro/government';
import { NEGATIVE_EXTERNALITY_TEMPLATES } from './micro/negative-externalities';
import { POSITIVE_EXTERNALITY_TEMPLATES } from './micro/positive-externalities';
import { MARKET_POWER_TEMPLATES } from './micro/firms';

export const MICRO_TEMPLATES: DiagramTemplate[] = [
  ...DEMAND_SUPPLY_TEMPLATES,
  ...ELASTICITY_TEMPLATES,
  ...GOVERNMENT_TEMPLATES,
  ...NEGATIVE_EXTERNALITY_TEMPLATES,
  ...POSITIVE_EXTERNALITY_TEMPLATES,
  ...MARKET_POWER_TEMPLATES,
];
