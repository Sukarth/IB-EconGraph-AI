import type { DiagramTemplate, SyllabusUnit } from './types';
import { MICRO_TEMPLATES } from './micro';
import { MACRO_TEMPLATES } from './macro';
import { GLOBAL_TEMPLATES } from './global';

export type { DiagramTemplate, SyllabusUnit } from './types';

/** Every ready-made diagram, in syllabus order (intro templates live in global.ts). */
export const ALL_TEMPLATES: DiagramTemplate[] = [
  ...GLOBAL_TEMPLATES.filter(t => t.unit === 'intro'),
  ...MICRO_TEMPLATES,
  ...MACRO_TEMPLATES,
  ...GLOBAL_TEMPLATES.filter(t => t.unit !== 'intro'),
];

// Template ids are stored with graphs made from them and used as React keys:
// catch a duplicate as soon as the module loads in development.
if (import.meta.env?.DEV) {
  const seen = new Set<string>();
  for (const t of ALL_TEMPLATES) {
    if (seen.has(t.id)) throw new Error(`Duplicate diagram template id: ${t.id}`);
    seen.add(t.id);
  }
}

/** Display order and names of the syllabus units. */
export const SYLLABUS_UNITS: { id: SyllabusUnit; label: string; short: string }[] = [
  { id: 'intro', label: 'Introduction to economics', short: 'Intro' },
  { id: 'micro', label: 'Microeconomics', short: 'Micro' },
  { id: 'macro', label: 'Macroeconomics', short: 'Macro' },
  { id: 'global', label: 'The global economy', short: 'Global' },
  { id: 'development', label: 'Economic development', short: 'Development' },
];

/**
 * Lower-cased, accents removed, and the editor's sub/superscript markup
 * (`_ { } ^`) dropped. Applied to both the index and the query, so a curve
 * label typed the way the editor writes it (AD_1, MR_m, D_{L1}) still matches.
 */
const normalise = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[_{}^]/g, '');

/** Lower-cased text a template is searched by: its name, topic, keywords, description and curve labels. */
export function templateSearchText(t: DiagramTemplate): string {
  const curveLabels = t.data.curves.map(c => c.label).join(' ');
  return normalise([t.name, t.topic, t.description, ...(t.keywords ?? []), curveLabels, t.hl ? 'hl higher level' : ''].join(' '));
}

/**
 * Templates matching every word of `query` (in any order). An empty query
 * matches everything.
 */
export function searchTemplates(templates: DiagramTemplate[], query: string): DiagramTemplate[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (!words.length) return templates;
  return templates.filter(t => {
    const hay = templateSearchText(t);
    return words.every(w => hay.includes(w));
  });
}
