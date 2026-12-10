/**
 * The declarative diagram spec renderer, shared by the SEO pages and the social
 * preview cards so both draw the same diagram from the same source.
 *
 * Lives apart from generate-seo-pages.mjs because that file is a script: it
 * writes dist/ as a side effect of being imported, so nothing else can pull a
 * function out of it without triggering a build.
 */

export const esc = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Render label text with _x subscripts / ^x superscripts as SVG tspans. */
export function svgLabel(text) {
    let out = '';
    let i = 0;
    // After a sub/superscript, the baseline reset is carried onto the next
    // plain-text run (dy on real characters) rather than an empty whitespace
    // tspan, which would render a stray space inside the label.
    let pendingReset = null;
    while (i < text.length) {
        const ch = text[i];
        if ((ch === '_' || ch === '^') && i + 1 < text.length) {
            let token = text[i + 1];
            let consumed = 2;
            if (text[i + 1] === '{') {
                const close = text.indexOf('}', i + 2);
                if (close !== -1) {
                    token = text.slice(i + 2, close);
                    consumed = close - i + 1;
                }
            } else if (/[A-Za-z0-9]/.test(text[i + 1])) {
                // A run of letters and digits is one script (Q_opt), as in the editor.
                let j = i + 1;
                while (j < text.length && /[A-Za-z0-9]/.test(text[j])) j += 1;
                token = text.slice(i + 1, j);
                consumed = j - i;
            }
            const dy = ch === '_' ? '3' : '-4';
            out += `<tspan dy="${dy}" font-size="9">${esc(token)}</tspan>`;
            pendingReset = ch === '_' ? '-3' : '4';
            i += consumed;
        } else {
            // Gather the whole plain-text run and emit it once, applying any
            // pending baseline reset to it. A trailing '_' or '^' has nothing
            // to mark up and lands here, so always consume the character at i
            // to guarantee the outer loop makes progress.
            let j = i + 1;
            while (j < text.length && text[j] !== '_' && text[j] !== '^') j += 1;
            const run = text.slice(i, j);
            out += pendingReset !== null
                ? `<tspan dy="${pendingReset}">${esc(run)}</tspan>`
                : esc(run);
            pendingReset = null;
            i = j;
            continue;
        }
    }
    return out;
}

const r2 = (n) => Math.round(n * 100) / 100;

/**
 * Smooth path through every point: per-axis monotone cubic interpolation over
 * chord length, the same curve the editor draws for 'spline' curves
 * (utils/diagramGeometry.ts), so it never overshoots its points.
 */
export function splinePath(pts) {
    const p = pts.filter((q, i) => i === 0 || Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) > 1e-6);
    if (p.length < 2) return '';
    if (p.length === 2) return `M ${r2(p[0].x)},${r2(p[0].y)} L ${r2(p[1].x)},${r2(p[1].y)}`;
    const t = [0];
    for (let i = 1; i < p.length; i++) t[i] = t[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    const tangents = (v) => {
        const n = v.length, m = new Array(n).fill(0), h = [], s = [];
        for (let i = 0; i < n - 1; i++) { h[i] = t[i + 1] - t[i]; s[i] = h[i] ? (v[i + 1] - v[i]) / h[i] : 0; }
        for (let i = 1; i < n - 1; i++) {
            if (s[i - 1] * s[i] <= 0) continue;
            const q = (s[i - 1] * h[i] + s[i] * h[i - 1]) / (h[i - 1] + h[i]);
            m[i] = (Math.sign(s[i - 1]) + Math.sign(s[i])) * Math.min(Math.abs(s[i - 1]), Math.abs(s[i]), 0.5 * Math.abs(q));
        }
        m[0] = (3 * s[0] - m[1]) / 2;
        m[n - 1] = (3 * s[n - 2] - m[n - 2]) / 2;
        if (Math.sign(m[0]) !== Math.sign(s[0])) m[0] = 0;
        if (Math.sign(m[n - 1]) !== Math.sign(s[n - 2])) m[n - 1] = 0;
        return m;
    };
    const mx = tangents(p.map((q) => q.x)), my = tangents(p.map((q) => q.y));
    let d = `M ${r2(p[0].x)},${r2(p[0].y)}`;
    for (let i = 0; i < p.length - 1; i++) {
        const h = t[i + 1] - t[i];
        d += ` C ${r2(p[i].x + (h * mx[i]) / 3)},${r2(p[i].y + (h * my[i]) / 3)} ${r2(p[i + 1].x - (h * mx[i + 1]) / 3)},${r2(p[i + 1].y - (h * my[i + 1]) / 3)} ${r2(p[i + 1].x)},${r2(p[i + 1].y)}`;
    }
    return d;
}

/** A dark arrow with a filled head; `bend` as in the editor's Arrow.bend. */
export function arrowSvg(from, to, bend = 0, color = '#111827', width = 1.75) {
    const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1;
    const c = { x: (from.x + to.x) / 2 + (dy / len) * 2 * bend * len, y: (from.y + to.y) / 2 + (-dx / len) * 2 * bend * len };
    const head = Math.min(6 + width * 3, len * 0.45), half = head * 0.42;
    const tail = bend ? c : from;
    const td = Math.hypot(to.x - tail.x, to.y - tail.y) || 1;
    const ux = (to.x - tail.x) / td, uy = (to.y - tail.y) / td;
    const bx = to.x - ux * head, by = to.y - uy * head;
    const end = { x: to.x - ux * head * 0.7, y: to.y - uy * head * 0.7 };
    const shaft = bend
        ? `M ${r2(from.x)},${r2(from.y)} Q ${r2(c.x)},${r2(c.y)} ${r2(end.x)},${r2(end.y)}`
        : `M ${r2(from.x)},${r2(from.y)} L ${r2(end.x)},${r2(end.y)}`;
    return `<path d="${shaft}" fill="none" stroke="${color}" stroke-width="${width}"/>`
        + `<polygon points="${r2(to.x)},${r2(to.y)} ${r2(bx - uy * half)},${r2(by + ux * half)} ${r2(bx + uy * half)},${r2(by - ux * half)}" fill="${color}"/>`;
}

/** Render the declarative diagram spec into an inline SVG. */
export function renderDiagramSvg(page) {
    const { diagram, axes } = page;
    if (!diagram) return '';
    const W = 520, H = 360, PAD = 52;
    const sx = (x) => PAD + (x / 100) * (W - PAD - 24);
    const sy = (y) => H - PAD - (y / 100) * (H - PAD - 28);

    let body = '';

    for (const line of diagram.lines ?? []) {
        const [x1, y1, x2, y2, color, label, dashed] = line;
        body += `<line x1="${sx(x1)}" y1="${sy(y1)}" x2="${sx(x2)}" y2="${sy(y2)}" stroke="${color}" stroke-width="2.5" stroke-linecap="round"${dashed ? ' stroke-dasharray="6,5"' : ''}/>`;
        if (label) {
            body += `<text x="${sx(x2) + 6}" y="${sy(y2) + 4}" fill="${color}" font-size="13" font-weight="700">${svgLabel(label)}</text>`;
        }
    }

    for (const curve of diagram.curves ?? []) {
        const [x1, y1, cx, cy, x2, y2, color, label] = curve;
        body += `<path d="M ${sx(x1)} ${sy(y1)} Q ${sx(cx)} ${sy(cy)} ${sx(x2)} ${sy(y2)}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>`;
        if (label) {
            body += `<text x="${sx(x2) + 6}" y="${sy(y2) + 4}" fill="${color}" font-size="13" font-weight="700">${svgLabel(label)}</text>`;
        }
    }

    // splines: [[[x, y], ...], color, label, dashed], a smooth curve through every point.
    for (const spline of diagram.splines ?? []) {
        const [pts, color, label, dashed] = spline;
        const px = pts.map(([x, y]) => ({ x: sx(x), y: sy(y) }));
        body += `<path d="${splinePath(px)}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"${dashed ? ' stroke-dasharray="6,5"' : ''}/>`;
        if (label && px.length) {
            const end = px[px.length - 1];
            body += `<text x="${end.x + 6}" y="${end.y + 4}" fill="${color}" font-size="13" font-weight="700">${svgLabel(label)}</text>`;
        }
    }

    // arrows: [x1, y1, x2, y2, bend?], e.g. a curve shift.
    for (const arrow of diagram.arrows ?? []) {
        const [x1, y1, x2, y2, bend = 0] = arrow;
        body += arrowSvg({ x: sx(x1), y: sy(y1) }, { x: sx(x2), y: sy(y2) }, bend);
    }

    // points: [x, y, label, xLabel?, yLabel?]
    for (const point of diagram.points ?? []) {
        const [x, y, label, xLabel, yLabel] = point;
        body += `<line x1="${sx(x)}" y1="${sy(y)}" x2="${sx(x)}" y2="${sy(0)}" stroke="#9ca3af" stroke-width="1" stroke-dasharray="4,4"/>`;
        body += `<line x1="${sx(0)}" y1="${sy(y)}" x2="${sx(x)}" y2="${sy(y)}" stroke="#9ca3af" stroke-width="1" stroke-dasharray="4,4"/>`;
        body += `<circle cx="${sx(x)}" cy="${sy(y)}" r="5" fill="#111827" stroke="#fff" stroke-width="2"/>`;
        if (label) body += `<text x="${sx(x) + 8}" y="${sy(y) - 8}" fill="#111827" font-size="12.5" font-weight="700">${svgLabel(label)}</text>`;
        if (xLabel) body += `<text x="${sx(x)}" y="${sy(0) + 16}" fill="#111827" font-size="12" font-weight="600" text-anchor="middle">${svgLabel(xLabel)}</text>`;
        if (yLabel) body += `<text x="${sx(0) - 6}" y="${sy(y) + 4}" fill="#111827" font-size="12" font-weight="600" text-anchor="end">${svgLabel(yLabel)}</text>`;
    }

    return `
<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(page.keyword)} illustration" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <marker id="ah" markerWidth="6" markerHeight="7" refX="2.5" refY="3" orient="auto"><polygon points="0 0, 6 3, 0 6" fill="#374151"/></marker>
  </defs>
  <rect width="${W}" height="${H}" fill="#ffffff" rx="12"/>
  ${diagram.showAxes === false ? '' : `<line x1="${sx(0)}" y1="${sy(0)}" x2="${W - 12}" y2="${sy(0)}" stroke="#374151" stroke-width="2" marker-end="url(#ah)"/>
  <line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(0)}" y2="14" stroke="#374151" stroke-width="2" marker-end="url(#ah)"/>
  <text x="${W - 16}" y="${sy(0) + 26}" fill="#374151" font-size="12.5" font-weight="600" text-anchor="end">${esc(axes[0])}</text>
  <text x="${sx(0) + 10}" y="22" fill="#374151" font-size="12.5" font-weight="600">${esc(axes[1])}</text>`}
  ${body}
</svg>`;
}
