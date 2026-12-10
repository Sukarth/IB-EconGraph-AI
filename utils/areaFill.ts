/**
 * "Paint bucket" for the fill tool: find the closed area around a click,
 * bounded by the curves, the dotted drop lines and the axes, and return its
 * outline as a polygon. Works by rasterising the boundaries on an offscreen
 * canvas, flood filling from the click, and tracing the filled patch's edge.
 */
import { simplifyPolyline, type Pt } from './diagramGeometry';

export interface FillInput {
    /** Plot rectangle in screen space; the fill never leaves it. */
    plot: { x0: number; y0: number; x1: number; y1: number };
    /** Boundary polylines in screen space. */
    boundaries: Pt[][];
    seed: Pt;
    /** Raster resolution multiplier (2 = two canvas pixels per screen unit). */
    scale?: number;
    /** Treat reaching the top or right edge as "not enclosed" (default true). */
    rejectOpen?: boolean;
}

/**
 * How far a filled patch runs along the open top or right edge of the plot,
 * in canvas pixels: the number of distinct columns (top) plus rows (right)
 * where a filled pixel touches the border's own stroke, not a line drawn over
 * it. An area that leaked out runs along the edge for a long way; a closed
 * area whose corner merely reaches the edge (a demand curve starting at the
 * top of the y axis, the apex of consumer surplus beneath it) touches it at a
 * few pixels only, where the lines converge. Exported for tests.
 */
export function openEdgeContact(
    mask: Uint8Array, wall: Uint8Array, lineWall: Uint8Array, W: number, H: number, scale: number,
): number {
    // The border stroke (1.5 * scale wide, centred one pixel in) and its
    // anti-aliased fringe.
    const band = Math.ceil(2 * scale) + 1;
    const borderOnly = (x: number, y: number) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return false;
        const i = y * W + x;
        return wall[i] === 1 && lineWall[i] === 0;
    };
    const cols = new Set<number>(), rows = new Set<number>();
    const touches = (x: number, y: number, edge: (nx: number, ny: number) => boolean) =>
        ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([dx, dy]) => edge(x + dx, y + dy) && borderOnly(x + dx, y + dy));
    const onTop = (nx: number, ny: number) => ny <= band && nx > band;
    const onRight = (nx: number, ny: number) => nx >= W - 1 - band && ny < H - 1 - band;
    for (let y = 0; y <= band + 1 && y < H; y++) {
        for (let x = 0; x < W; x++) if (mask[y * W + x] && touches(x, y, onTop)) cols.add(x);
    }
    for (let y = 0; y < H; y++) {
        for (let x = Math.max(0, W - 2 - band); x < W; x++) if (mask[y * W + x] && touches(x, y, onRight)) rows.add(y);
    }
    return cols.size + rows.size;
}

// Moore neighbourhood, clockwise on screen (y down), starting west.
const N8: [number, number][] = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
const dirIndex = (dx: number, dy: number) => N8.findIndex(([x, y]) => x === dx && y === dy);

/**
 * Returns the outline, `'open'` when the area is not enclosed (the fill ran
 * out to the top or right edge of the plot, where there is no axis, which
 * almost always means a gap between a curve's end and an axis), or null when
 * there is nothing to fill at the click.
 */
export function traceFillRegion({ plot, boundaries, seed, scale = 2, rejectOpen = true }: FillInput): Pt[] | 'open' | null {
    const W = Math.ceil((plot.x1 - plot.x0) * scale) + 2;
    const H = Math.ceil((plot.y1 - plot.y0) * scale) + 2;
    if (W < 4 || H < 4) return null;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    const tx = (x: number) => (x - plot.x0) * scale + 1;
    const ty = (y: number) => (y - plot.y0) * scale + 1;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5 * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const poly of boundaries) {
        if (poly.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(tx(poly[0].x), ty(poly[0].y));
        for (let i = 1; i < poly.length; i++) ctx.lineTo(tx(poly[i].x), ty(poly[i].y));
        ctx.stroke();
    }
    // The lines first, then the plot border, so the border's own pixels (the
    // open edge) can be told apart from a line running along or into it.
    const linePixels = ctx.getImageData(0, 0, W, H).data;
    const lineWall = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) lineWall[i] = linePixels[i * 4 + 3] > 40 ? 1 : 0;
    ctx.strokeRect(1, 1, W - 2, H - 2);

    const pixels = ctx.getImageData(0, 0, W, H).data;
    const wall = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) wall[i] = pixels[i * 4 + 3] > 40 ? 1 : 0;

    let sx = Math.round(tx(seed.x)), sy = Math.round(ty(seed.y));
    if (sx < 1 || sy < 1 || sx >= W - 1 || sy >= H - 1) return null;
    if (wall[sy * W + sx]) {
        // Clicked right on a line: nudge to the nearest open pixel.
        let found = false;
        for (let r = 1; r <= 3 * scale && !found; r++) {
            for (const [dx, dy] of N8) {
                const x = sx + dx * r, y = sy + dy * r;
                if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && !wall[y * W + x]) { sx = x; sy = y; found = true; break; }
            }
        }
        if (!found) return null;
    }

    // Flood fill (4-connected).
    const mask = new Uint8Array(W * H);
    const queue = new Int32Array(W * H);
    let head = 0, tail = 0;
    queue[tail++] = sy * W + sx;
    mask[sy * W + sx] = 1;
    while (head < tail) {
        const idx = queue[head++];
        const x = idx % W, y = (idx - x) / W;
        const visit = (nx: number, ny: number) => {
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
            const n = ny * W + nx;
            if (mask[n] || wall[n]) return;
            mask[n] = 1;
            queue[tail++] = n;
        };
        visit(x + 1, y); visit(x - 1, y); visit(x, y + 1); visit(x, y - 1);
    }

    // Reaching the open top or right edge means the area is not enclosed.
    if (rejectOpen && openEdgeContact(mask, wall, lineWall, W, H, scale) > 4 * scale) return 'open';

    // Grow into the boundary lines by about half their width, so the shading
    // meets the lines instead of leaving a thin white gap.
    for (let it = 0; it < Math.ceil(0.9 * scale); it++) {
        const grow: number[] = [];
        for (let y = 1; y < H - 1; y++) {
            for (let x = 1; x < W - 1; x++) {
                const i = y * W + x;
                if (mask[i] || !wall[i]) continue;
                if (mask[i - 1] || mask[i + 1] || mask[i - W] || mask[i + W]) grow.push(i);
            }
        }
        for (const i of grow) mask[i] = 1;
    }

    // Outer boundary: Moore-neighbour tracing from the top-left filled pixel.
    let start = -1;
    for (let i = 0; i < W * H; i++) if (mask[i]) { start = i; break; }
    if (start < 0) return null;
    const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;
    const sx0 = start % W, sy0 = (start - sx0) / W;
    let px = sx0, py = sy0, back = 0; // came from the west, which is empty
    const startBack = back;
    const contour: Pt[] = [{ x: px, y: py }];
    for (let iter = 0; iter < 4 * W * H; iter++) {
        let found = -1;
        for (let k = 1; k <= 8; k++) {
            const d = (back + k) % 8;
            if (filled(px + N8[d][0], py + N8[d][1])) { found = d; break; }
        }
        if (found < 0) break; // single pixel
        const prev = (found + 7) % 8;
        const bx = px + N8[prev][0], by = py + N8[prev][1];
        const nx = px + N8[found][0], ny = py + N8[found][1];
        back = dirIndex(bx - nx, by - ny);
        px = nx; py = ny;
        if (px === sx0 && py === sy0 && back === startBack) break;
        if (px === sx0 && py === sy0 && contour.length > 4 * (W + H)) break;
        contour.push({ x: px, y: py });
        if (back < 0) break;
    }
    if (contour.length < 3) return null;

    const simplified = simplifyPolyline(contour, 0.75 * scale);
    if (simplified.length < 3) return null;
    return simplified.map(p => ({ x: plot.x0 + (p.x - 1) / scale, y: plot.y0 + (p.y - 1) / scale }));
}
