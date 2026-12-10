import type { DiagramTemplate } from './types';
import { BUSINESS_CYCLE_TEMPLATES } from './macro/businessCycle';
import { ADAS_TEMPLATES } from './macro/adas';
import { KEYNESIAN_TEMPLATES } from './macro/keynesian';
import { OBJECTIVES_TEMPLATES } from './macro/objectives';
import { INEQUALITY_TEMPLATES } from './macro/inequality';
import { POLICY_TEMPLATES } from './macro/policies';

/** Macroeconomics templates: business cycle, AD-AS, objectives, inequality and policies. */
export const MACRO_TEMPLATES: DiagramTemplate[] = [
    ...BUSINESS_CYCLE_TEMPLATES,
    ...ADAS_TEMPLATES,
    ...KEYNESIAN_TEMPLATES,
    ...OBJECTIVES_TEMPLATES,
    ...INEQUALITY_TEMPLATES,
    ...POLICY_TEMPLATES,
];
