import type { DiagramData } from '../types';

export type SyllabusUnit = 'intro' | 'micro' | 'macro' | 'global' | 'development';

export interface DiagramTemplate {
  id: string;            // stable kebab-case, globally unique; prefix with unit, e.g. 'micro-demand-increase'
  name: string;          // short, e.g. 'Increase in demand'
  description: string;   // one plain sentence of what it shows
  unit: SyllabusUnit;
  topic: string;         // syllabus topic heading, e.g. 'Demand', 'Elasticities', 'Market failure', 'Exchange rates'
  hl?: boolean;          // true for HL-only content
  keywords?: string[];   // search terms students would type, e.g. ['shift', 'income', 'normal good']
  data: DiagramData;     // COMPLETE diagram: title, summary, caption, xAxis/yAxis labels and ranges, curves, annotatedPoints, shadedRegions, textLabels, arrows
}
