// Microeconomics diagram templates (syllabus unit 2): demand and supply,
// elasticities, government intervention, market failure and market power.
// The templates are defined in ./micro/*.ts and re-exported here as one list.
import type { DiagramTemplate } from './types';
import { DEMAND_SUPPLY_TEMPLATES } from './micro/demand-supply';
import { ELASTICITY_TEMPLATES } from './micro/elasticities';

export const MICRO_TEMPLATES: DiagramTemplate[] = [
  ...DEMAND_SUPPLY_TEMPLATES,
  ...ELASTICITY_TEMPLATES,
];
