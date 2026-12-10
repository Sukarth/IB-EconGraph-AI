// Economics of inequality and poverty: Lorenz curves and the Gini
// coefficient (Tragakes ch 12).
import type { DiagramTemplate } from '../types';
import type { Curve, Point } from '../../types';
import { AXES, COLOR, arrow, point, pt, region, sampleSpline, segment, spline, text, tpl, xMark, yMark } from './helpers';

const TOPIC = 'Inequality and poverty';
const MAX = 106;
const RANGE: [number, number] = [0, MAX];

// Curve labels. Every curve here meets the others at both corners, so each is
// drawn from (100, 100) back to the origin: its label then starts just above
// and right of the origin (editor pixels (67, 483) on the 800 x 550 canvas,
// 60px padding), and labelOffset moves it from there to data point (x, y),
// where the label's last line starts.
const labelAt = (x: number, y: number): Point => ({
    x: Math.round(60 + (x * 680) / MAX - 67),
    y: Math.round(490 - (y * 430) / MAX - 483),
});
const fromTop = (pts: Point[]) => [...pts].reverse();

const equality = (at: Point) =>
    segment('equality', 'Line of perfect\nequality', COLOR.lras, pt(100, 100), pt(0, 0), { labelOffset: labelAt(at.x, at.y) });
const lorenzCurve = (id: string, label: string, color: string, pts: Point[], at: Point, extra: Partial<Curve> = {}) =>
    spline(id, label, color, fromTop(pts), { labelOffset: labelAt(at.x, at.y), ...extra });
const box = () => [
    segment('box-top', '', COLOR.lras, pt(0, 100), pt(100, 100), { width: 1.5 }),
    segment('box-right', '', COLOR.lras, pt(100, 0), pt(100, 100), { width: 1.5 }),
];
const ticks = () => [20, 40, 60, 80, 100].flatMap(v => [xMark(v, String(v), 12), yMark(v, String(v), 12)]);

const lorenz = (inner: Point[]) => [pt(0, 0), ...inner, pt(100, 100)];
const MORE_EQUAL = lorenz([pt(20, 12), pt(40, 27), pt(60, 45), pt(80, 66)]);
const LESS_EQUAL = lorenz([pt(20, 6), pt(40, 14), pt(60, 26), pt(80, 45)]);

/** Height of a Lorenz curve at x, read off its drawn spline. */
function yAt(curve: Point[], x: number): number {
    const s = sampleSpline(curve, 24, RANGE, RANGE);
    for (let i = 1; i < s.length; i++) {
        if (s[i].x >= x) {
            const a = s[i - 1], b = s[i];
            return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1);
        }
    }
    return s[s.length - 1].y;
}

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
        equality(pt(20, 42)),
        lorenzCurve('lorenz-a', 'Country A', COLOR.alt, MORE_EQUAL, pt(50, 29.5), { fontSize: 12 }),
        lorenzCurve('lorenz-b', 'Country B', COLOR.pc, LESS_EQUAL, pt(70, 20), { fontSize: 13 }),
    ],
    points: [
        ...MORE_EQUAL.slice(1, -1).map((p, i) => point(p, { label: 'efgh'[i], pos: 'top-left', dotted: false })),
        ...LESS_EQUAL.slice(1, -1).map((p, i) => point(p, { label: 'abcd'[i], pos: 'bottom-right', dotted: false })),
        ...ticks(),
    ],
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
        curves: [...box(), equality(pt(20, 42)), lorenzCurve('lorenz', 'Lorenz curve', COLOR.pc, curve, pt(40, 7.5))],
        regions: [
            { ...region('area-a', 'A', 'rgba(139, 92, 246, 0.18)', along), labelPoint: pt(58, 43), fontSize: 18 },
            { ...region('area-b', 'B', 'rgba(16, 185, 129, 0.15)', [...along, pt(100, 0)]), labelPoint: pt(80, 22), fontSize: 18 },
        ],
        labels: [text('formula', 30, 85, 'Gini coefficient = A / (A + B)', { fontSize: 15 })],
    });
})();

// Tragakes Fig 12.4
const redistribution = (() => {
    // Arrows from the curve before redistribution up to the one after it.
    const shifts = [42, 62, 82].map((x, i) => arrow(`shift-${i + 1}`,
        pt(x, yAt(LESS_EQUAL, x) + 1.5), pt(x - 5, yAt(MORE_EQUAL, x - 5) - 1.5), { color: COLOR.alt }));
    return tpl({
        id: 'macro-lorenz-redistribution',
        name: 'Redistribution and the Lorenz curve',
        description: 'Policies that redistribute income (progressive taxes, transfer payments) move the Lorenz curve closer to the line of perfect equality.',
        topic: TOPIC,
        keywords: ['Lorenz curve', 'redistribution', 'progressive tax', 'transfer payments', 'income equality', 'Gini coefficient'],
    }, {
        axes: AXES.lorenz,
        curves: [
            ...box(),
            equality(pt(10, 34)),
            lorenzCurve('before', 'Before\nredistribution', COLOR.pc, LESS_EQUAL, pt(68, 12)),
            lorenzCurve('after', 'After\nredistribution', COLOR.alt, MORE_EQUAL, pt(8, 70)),
        ],
        points: ticks(),
        arrows: [
            // The label after redistribution sits above the line of equality, as there is no room between the curves.
            arrow('to-after', pt(22, 67), pt(47.5, yAt(MORE_EQUAL, 47.5) + 1.5)),
            ...shifts,
        ],
    });
})();

export const INEQUALITY_TEMPLATES: DiagramTemplate[] = [compare, gini, redistribution];
