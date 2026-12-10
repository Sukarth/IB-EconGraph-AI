import React, { useMemo, useRef, useState } from 'react';
import { Search, LayoutTemplate, Plus, Replace, X } from 'lucide-react';
import { Modal } from './Modal';
import TemplateThumbnail, { ThumbnailScrollRoot } from './TemplateThumbnail';
import { ALL_TEMPLATES, SYLLABUS_UNITS, searchTemplates, type DiagramTemplate, type SyllabusUnit } from '../templates';
import { isMultiPanel } from '../utils/panels';

export type TemplateApplyMode = 'replace' | 'insert';

export interface TemplateGalleryProps {
    isOpen: boolean;
    onClose: () => void;
    /** Called with the chosen template; the gallery closes itself afterwards. */
    onApply: (template: DiagramTemplate, mode: TemplateApplyMode) => void;
    /**
     * 'editor': picking a template replaces the open diagram (one undo step) and
     * "Add to diagram" merges it in. 'new': picking starts a new graph from it.
     */
    context?: 'editor' | 'new';
}

type UnitFilter = SyllabusUnit | 'all';

interface TopicGroup { topic: string; templates: DiagramTemplate[] }
interface UnitGroup { unit: SyllabusUnit; label: string; topics: TopicGroup[]; count: number }

/** Group templates by unit (syllabus order), then by topic in first-seen order. */
function groupTemplates(list: DiagramTemplate[]): UnitGroup[] {
    return SYLLABUS_UNITS.map(u => {
        const topics: TopicGroup[] = [];
        for (const t of list) {
            if (t.unit !== u.id) continue;
            let g = topics.find(x => x.topic === t.topic);
            if (!g) topics.push(g = { topic: t.topic, templates: [] });
            g.templates.push(t);
        }
        return { unit: u.id, label: u.label, topics, count: topics.reduce((n, g) => n + g.templates.length, 0) };
    }).filter(g => g.count > 0);
}

const sectionId = (unit: string, topic: string) => `tpl-${unit}-${topic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

const TemplateGallery: React.FC<TemplateGalleryProps> = ({ isOpen, onClose, onApply, context = 'editor' }) => {
    const [query, setQuery] = useState('');
    const [unit, setUnit] = useState<UnitFilter>('all');
    const [hideHL, setHideHL] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    const matches = useMemo(
        () => searchTemplates(ALL_TEMPLATES, query).filter(t => !hideHL || !t.hl),
        [query, hideHL],
    );
    const unitCounts = useMemo(() => {
        const c: Record<string, number> = { all: matches.length };
        for (const t of matches) c[t.unit] = (c[t.unit] ?? 0) + 1;
        return c;
    }, [matches]);
    // A search can leave the chosen unit with no matches, which disables its
    // chip while it stays selected: the cards area then claimed nothing
    // matched although other units had results, and a disabled chip cannot
    // be un-pressed. Fall back to all units until the chosen one has matches
    // again (the choice itself is kept, so clearing the search restores it).
    const effectiveUnit: UnitFilter = unit !== 'all' && !unitCounts[unit] ? 'all' : unit;
    const groups = useMemo(
        () => groupTemplates(effectiveUnit === 'all' ? matches : matches.filter(t => t.unit === effectiveUnit)),
        [matches, effectiveUnit],
    );

    const apply = (t: DiagramTemplate, mode: TemplateApplyMode) => {
        onApply(t, mode);
        onClose();
    };

    // Scroll a topic to just below its unit's sticky heading, which would
    // otherwise cover the topic's own heading.
    const jumpTo = (id: string) => {
        const el = document.getElementById(id);
        const box = scrollRef.current;
        if (!el || !box) return;
        const sticky = el.closest('section')?.querySelector('h3');
        const offset = el.getBoundingClientRect().top - box.getBoundingClientRect().top;
        box.scrollTo({ top: box.scrollTop + offset - (sticky?.offsetHeight ?? 32) - 6, behavior: 'smooth' });
    };

    const shownCount = groups.reduce((n, g) => n + g.count, 0);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={context === 'new' ? 'Start from a template' : 'Diagram templates'}
            size="full"
        >
            <div className="flex flex-col h-[78vh] max-w-7xl mx-auto -m-1">
                {/* Search and filters */}
                <div className="flex flex-wrap items-center gap-3 pb-3 border-b border-gray-100">
                    <div className="relative flex-1 min-w-[220px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search diagrams: tariff, PPC, appreciation, J-curve..."
                            aria-label="Search diagram templates"
                            autoFocus
                            className="w-full pl-9 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
                        />
                        {query && (
                            <button
                                onClick={() => setQuery('')}
                                aria-label="Clear search"
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by unit">
                        {([{ id: 'all', short: 'All' }, ...SYLLABUS_UNITS] as { id: UnitFilter; short: string }[]).map(u => (
                            <button
                                key={u.id}
                                onClick={() => setUnit(u.id)}
                                aria-pressed={effectiveUnit === u.id}
                                disabled={u.id !== 'all' && !unitCounts[u.id]}
                                className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${effectiveUnit === u.id
                                    ? 'bg-blue-600 border-blue-600 text-white'
                                    : 'bg-white border-gray-200 text-gray-600 hover:border-blue-300 hover:text-blue-600'}`}
                            >
                                {u.short}
                                <span className={`ml-1.5 ${effectiveUnit === u.id ? 'text-blue-100' : 'text-gray-400'}`}>{unitCounts[u.id] ?? 0}</span>
                            </button>
                        ))}
                    </div>
                    <label className="flex items-center gap-2 text-xs text-gray-600 select-none cursor-pointer">
                        <input type="checkbox" checked={hideHL} onChange={(e) => setHideHL(e.target.checked)} className="rounded border-gray-300" />
                        Hide HL only
                    </label>
                </div>

                <div className="flex flex-1 min-h-0 pt-3 gap-4">
                    {/* Topic index */}
                    <nav className="hidden md:block w-52 shrink-0 overflow-y-auto pr-1" aria-label="Topics">
                        {groups.map(g => (
                            <div key={g.unit} className="mb-3">
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 px-2 mb-1">{g.label}</div>
                                {g.topics.map(tg => (
                                    <button
                                        key={tg.topic}
                                        onClick={() => jumpTo(sectionId(g.unit, tg.topic))}
                                        className="w-full flex items-center justify-between gap-2 px-2 py-1 text-sm text-left text-gray-600 rounded-md hover:bg-gray-100 hover:text-gray-900"
                                    >
                                        <span className="truncate">{tg.topic}</span>
                                        <span className="text-xs text-gray-400">{tg.templates.length}</span>
                                    </button>
                                ))}
                            </div>
                        ))}
                    </nav>

                    {/* Cards */}
                    <ThumbnailScrollRoot.Provider value={scrollRef}>
                    <div ref={scrollRef} className="flex-1 overflow-y-auto pr-1">
                        {shownCount === 0 && (
                            <div className="text-center py-16 text-gray-400">
                                <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                <p className="text-sm">No templates match "{query}"</p>
                            </div>
                        )}
                        {groups.map(g => (
                            <section key={g.unit} className="mb-6">
                                <h3 className="text-sm font-semibold text-gray-900 mb-2 sticky top-0 bg-white/95 backdrop-blur py-1 z-10">{g.label}</h3>
                                {g.topics.map(tg => (
                                    <div key={tg.topic} id={sectionId(g.unit, tg.topic)} className="mb-5">
                                        <h4 className="text-xs font-medium uppercase tracking-wider text-gray-500 mb-2">{tg.topic}</h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                            {tg.templates.map(t => (
                                                <TemplateCard key={t.id} template={t} context={context} onApply={apply} />
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </section>
                        ))}
                    </div>
                    </ThumbnailScrollRoot.Provider>
                </div>

                <p className="pt-3 border-t border-gray-100 text-xs text-gray-500">
                    {context === 'new'
                        ? 'Your new graph starts as a copy of the template. Every curve, point and label stays editable.'
                        : 'Using a template replaces the current diagram (Ctrl+Z brings it back). "Add" draws it on top of what is already there.'}
                </p>
            </div>
        </Modal>
    );
};

const TemplateCard: React.FC<{
    template: DiagramTemplate;
    context: 'editor' | 'new';
    onApply: (t: DiagramTemplate, mode: TemplateApplyMode) => void;
}> = ({ template: t, context, onApply }) => (
    // A plain container holding two sibling buttons, so neither is nested in
    // the other: the card-sized "use" button is laid over the whole card, and
    // "Add" sits above it.
    <div className="group relative flex flex-col bg-white border border-gray-200 rounded-xl overflow-hidden hover:border-blue-300 hover:shadow-md transition-all">
        <button
            type="button"
            aria-label={`${context === 'new' ? 'Start from' : 'Use'} template: ${t.name}`}
            onClick={() => onApply(t, 'replace')}
            className="absolute inset-0 z-[1] w-full h-full rounded-xl cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400"
        />
        <div className="bg-gray-50/60 border-b border-gray-100 p-2">
            <TemplateThumbnail data={t.data} />
        </div>
        <div className="p-3 flex-1 flex flex-col">
            <div className="flex items-start gap-2">
                <h5 className="text-sm font-medium text-gray-900 leading-snug flex-1">{t.name}</h5>
                {t.hl && (
                    <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-700" title="Higher Level only">HL</span>
                )}
            </div>
            <p className="mt-1 text-xs text-gray-500 line-clamp-2">{t.description}</p>
        </div>
        {/* Hidden until hover or focus on devices that can hover, and "Add"
            is not clickable while hidden, so a tap cannot hit it unseen.
            Touch screens cannot hover, so there it always shows. The wrapper
            and the badge never take clicks: they fall through to "use". */}
        <div className="absolute top-2 right-2 z-10 flex gap-1 pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
            {/* "Add" merges elements into the current diagram: not for multi-panel figures. */}
            {context === 'editor' && !isMultiPanel(t.data) && (
                <button
                    type="button"
                    onClick={() => onApply(t, 'insert')}
                    aria-label={`Add ${t.name} to the current diagram`}
                    title="Add to the current diagram"
                    className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md bg-white/95 border border-gray-200 text-gray-700 shadow-sm hover:border-blue-300 hover:text-blue-600 pointer-events-none group-hover:pointer-events-auto group-focus-within:pointer-events-auto [@media(hover:none)]:pointer-events-auto"
                >
                    <Plus className="w-3 h-3" /> Add
                </button>
            )}
            <span className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md bg-blue-600 text-white shadow-sm pointer-events-none">
                {context === 'new' ? <LayoutTemplate className="w-3 h-3" /> : <Replace className="w-3 h-3" />}
                {context === 'new' ? 'Start' : 'Use'}
            </span>
        </div>
    </div>
);

export default TemplateGallery;
