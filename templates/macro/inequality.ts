// Economics of inequality and poverty: Lorenz curves and the Gini
// coefficient (Tragakes ch 12).
import type { DiagramTemplate } from '../types';
import type { Point } from '../../types';
import { AXES, COLOR, arrow, point, pt, region, sampleSpline, segment, spline, text, tpl, xTick, yTick } from './helpers';

const TOPIC = 'Inequality and poverty';
const RANGE: [number, number] = [0, 106];

const equality = () => segment('equality', '', COLOR.lras, pt(0, 0), pt(100, 100));
const box = () => [
    segment('box-top', '', COLOR.lras, pt(0, 100), pt(100, 100), { width: 1.5 }),
    segment('box-right', '', COLOR.lras, pt(100, 0), pt(100, 100), { width: 1.5 }),
];
const ticks = () => [20, 40, 60, 80, 100].flatMap(v => [xTick(`x${v}`, v, String(v)), yTick(`y${v}`, v, String(v))]);

const lorenz = (inner: Point[]) => [pt(0, 0), ...inner, pt(100, 100)];
const MORE_EQUAL = lorenz([pt(20, 11), pt(40, 25), pt(60, 42), pt(80, 64)]);
const LESS_EQUAL = lorenz([pt(20, 6.5), pt(40, 15), pt(60, 27), pt(80, 46)]);

// Tragakes Fig 12.1
const compare = tpl({
    id: 'macro-lorenz-curves',
    name: 'Lorenz curves compared',
    description: 'The closer a Lorenz curve lies to the line of perfect equality, the more equal the distribution of income: country A is more equal than country B.',
    topic: TOPIC,
    keywords: ['Lorenz curve', 'income inequality', 'income distribution', 'line of perfect equality', 'quintiles', 'Gini'],
}, {
    axes: AXES.lorenz,
    curves: [
        ...box(),
        equality(),
        spline('lorenz-a', '', COLOR.alt, MORE_EQUAL),
        spline('lorenz-b', '', COLOR.pc, LESS_EQUAL),
    ],
    points: [
        ...MORE_EQUAL.slice(1, -1).map((p, i) => point(p, { label: 'efgh'[i], pos: 'top-left', dotted: false })),
        ...LESS_EQUAL.slice(1, -1).map((p, i) => point(p, { label: 'abcd'[i], pos: 'bottom-right', dotted: false })),
    ],
    labels: [
        ...ticks(),
        text('equality-name', 28, 62, 'perfect income equality'),
        text('a-name', 60, 51, 'Country A', { color: COLOR.alt }),
        text('b-name', 76, 30, 'Country B', { color: COLOR.pc }),
    ],
    arrows: [arrow('to-equality', pt(33, 59), pt(43.5, 45.5))],
});

// Tragakes Fig 12.2
const gini = (() => {
    const curve = LESS_EQUAL;
    const along = sampleSpline(curve, 12, RANGE, RANGE);
    return tpl({
        id: 'macro-gini-coefficient',
        name: 'The Gini coefficient',
        description: 'The Gini coefficient is area A (between the line of perfect equality and the Lorenz curve) divided by the whole area A + B under the line of equality.',
        topic: TOPIC,
        keywords: ['Gini coefficient', 'Gini index', 'Lorenz curve', 'income inequality', 'A / (A + B)'],
    }, {
        axes: AXES.lorenz,
        curves: [...box(), equality(), spline('lorenz', '', COLOR.pc, curve)],
        regions: [
            region('area-a', '', 'rgba(139, 92, 246, 0.18)', along),
            region('area-b', '', 'rgba(16, 185, 129, 0.15)', [...along, pt(100, 0)]),
        ],
        labels: [
            text('a', 60, 44, 'A', { fontSize: 18, fontWeight: 'bold' }),
            text('b', 80, 22, 'B', { fontSize: 18, fontWeight: 'bold' }),
            text('formula', 30, 85, 'Gini coefficient = A / (A + B)', { fontSize: 15 }),
            text('lorenz-name', 31, 17.5, 'Lorenz curve', { color: COLOR.pc }),
            text('equality-name', 36, 52, 'line of perfect equality'),
        ],
    });
})();

// Tragakes Fig 12.4
const redistribution = tpl({
    id: 'macro-lorenz-redistribution',
    name: 'Redistribution and the Lorenz curve',
    description: 'Policies that redistribute income (progressive taxes, transfer payments) move the Lorenz curve closer to the line of perfect equality.',
    topic: TOPIC,
    keywords: ['Lorenz curve', 'redistribution', 'progressive tax', 'transfer payments', 'income equality', 'Gini coefficient'],
}, {
    axes: AXES.lorenz,
    curves: [
        ...box(),
        equality(),
        spline('before', '', COLOR.pc, LESS_EQUAL),
        spline('after', '', COLOR.alt, MORE_EQUAL),
    ],
    labels: [
        ...ticks(),
        text('equality-name', 28, 74, 'perfect income equality'),
        text('after-name', 22, 50, 'after redistribution', { color: COLOR.alt }),
        text('before-name', 80, 18, 'before redistribution', { color: COLOR.pc }),
    ],
    arrows: [
        arrow('to-equality', pt(36, 71), pt(54.5, 56)),
        arrow('to-after', pt(28, 47), pt(37.5, 24.5)),
        arrow('to-before', pt(76, 21), pt(68.5, 33.5)),
        ...[[41, 16.6, 36.5, 21.6], [61, 29.4, 56.5, 36.2], [81, 52, 77, 57.5]].map(([x1, y1, x2, y2], i) =>
            arrow(`shift-${i + 1}`, pt(x1, y1), pt(x2, y2), { color: COLOR.alt })),
    ],
});

export const INEQUALITY_TEMPLATES: DiagramTemplate[] = [compare, gini, redistribution];
