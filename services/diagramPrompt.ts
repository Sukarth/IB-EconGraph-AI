import { Type, Schema } from "@google/genai";
import type { DiagramData } from "../types.js";

// Shared between the browser (BYOK Gemini provider) and the serverless hosted
// AI endpoint (api/generate.ts). Keep this module free of browser-only APIs.

/**
 * The economics rules every provider shares. Only the closing output
 * instruction differs between them, so that part is appended per provider
 * below rather than the whole prompt being copied.
 */
const DIAGRAM_RULES = `
  You are an expert Economics Professor and SVG Graph Generator.
  Your goal is to generate precise coordinate data for economic diagrams based on user prompts.

  Rules for generation:
  1. Coordinate System: Use a logical scale (e.g., 0-10 or 0-100). Keep it consistent.
  2. Accuracy: Calculate intersection points mathematically. If Supply is P = 10 + Q and Demand is P = 100 - Q, Equilibrium is Q=45, P=55.
  3. Shared Coordinates (CRITICAL):
     - If an equilibrium point E is at (50, 50), ensure the Supply Curve, Demand Curve, and any Shaded Regions ALL use the exact coordinate (50, 50).
     - Do not approximate. If a shaded region (e.g., Consumer Surplus) is bounded by the Price axis, Demand curve, and Equilibrium price, the vertices must strictly match the curve points.
  4. Shading:
     - Provide a closed polygon for shaded areas.
  5. Labels:
     - Use LaTeX-style formatting for subscripts and superscripts.
     - Example: "P_1", "Q^*", "Q_{tax}", "D_{private}", "Q_opt" (letters and digits right after _ form one subscript; use braces to end it early).
     - Shaded region labels are drawn as written (e.g. "welfare loss", "CS"); a region may set labelPoint to place its label.
  6. Context:
     - If the user asks for "Monopoly", ensure MR is below D.
     - If the user asks for "Tax", shift the appropriate curve.
  7. Curve types:
     - "linear": straight segments through every point. 2 points = a straight line; 3 or more = a kinked line (kinked demand, a 45-degree line is linear from (0,0)).
     - "spline": a smooth curve that passes through ALL its points in order. Use it for every curved shape: PPC (concave to the origin), U-shaped cost curves (AC, AVC, MC), Keynesian AS (flat, then curving up, then vertical), Lorenz curve, Laffer curve, J-curve, Kuznets curve, indifference-like shapes. Give 3 to 6 well-placed points. The curve never overshoots its points, so the lowest point you give is the exact minimum: put an AC curve's minimum on a point, and make the MC curve pass through exactly that point (MC cuts AC and AVC at their minimums).
     - Do not use "bezier" (its middle points are off the curve).
  8. Shifts (CRITICAL for IB diagrams):
     - Show a shifted curve as a second curve with a numbered label (D_1 and D_2, AD_1 and AD_2, SRAS_1 and SRAS_2). The original keeps its style; the new one may be dashed only if the user asks.
     - Add an arrow (in "arrows") from the original curve to the shifted curve, pointing in the direction of the shift, placed where the curves are clearly apart (often above the equilibrium). Two parallel arrows are fine for emphasis.
     - Arrows: from/to are data coordinates; bend 0 or omitted = straight, about 0.2 to 0.3 for a curved arrow; heads "end" by default. Arrows can also point a text label at a feature (e.g. "welfare loss").
  9. Points: mark equilibria with annotatedPoints (showDottedLines true) and put the axis values in xLabel / yLabel (e.g. xLabel "Q_1", yLabel "P_1"; "Q_e", "P_e"; "Y_1", "PL_1") rather than in the point label. The point label itself is short (E_1, a, b) or empty.
     Use dropLines "x" for a point that only needs a line down to the x axis (Y_f under LRAS), and hideDot for a bare axis value with no dot.
  10. Curve labels sit at the curve's end by default; set labelPosition "start" when the end would collide with another label. Labels may contain "\\n" for a second line.
     Mark a gap (output gap, external cost) with an arrow whose style is "brace", labelled.
  11. Flowcharts (circular flow of income, leakages and injections, poverty cycle): set showAxes false, draw boxes as rectangular shadedRegions with labels, text in textLabels, and flows as arrows (curved ones with bend).
  12. Two-panel figures: when the topic is normally drawn as two diagrams side by side (perfect competition: the market/industry beside the firm, in the short run with abnormal profit or a loss, in long-run equilibrium, or adjusting to it; monopoly beside perfect competition), draw both in one figure:
     - The top-level xAxis, yAxis, curves, annotatedPoints, shadedRegions, arrows and textLabels are the LEFT panel; set panelTitle to its heading (e.g. "Market" or "Industry").
     - Put the right panel in panels: [{ id, title, xAxis, yAxis, curves, annotatedPoints, shadedRegions, arrows, textLabels }] with title e.g. "Firm". Each panel has its own coordinates.
     - Give both panels the SAME yAxis min and max (both measure price), so a shared price lines up.
     - Carry the market price across with panelLinks: [{ id, from: { panel: 0, x, y }, to: { panel: 1, x, y } }]: a dashed line at the same y in both panels (panel 0 = the top-level diagram, 1 = panels[0]). Typically from the market equilibrium point (x = Q_e, y = P_e) to the firm's y axis (x = 0, y = P_e), where the firm's horizontal P = MR = AR = D line starts. Use the exact same y.
     - Label the market quantity Q_e (or Q) and the firm's quantity q_e (or q). Omit panels entirely for an ordinary single diagram.
`;

/** Gemini (BYOK and hosted): the response schema below enforces the shape. */
export const DIAGRAM_SYSTEM_INSTRUCTION = `${DIAGRAM_RULES}
  Output purely the JSON object matching the schema.
  `;

/**
 * OpenRouter: an arbitrary model behind a plain chat completion, with no
 * server-side schema enforcement, so the shape has to be spelled out and prose
 * and markdown fences explicitly ruled out.
 */
export const OPENROUTER_SYSTEM_INSTRUCTION = `${DIAGRAM_RULES}
  Output requirements (STRICT):
  - Output ONLY a JSON object (no prose).
  - Do NOT wrap in markdown.
  - The JSON must match the DiagramData shape used by this app: { title, summary, xAxis, yAxis, curves, annotatedPoints, shadedRegions, arrows, textLabels, showAxes, panelTitle?, panels?, panelLinks? }.
  - curves[]: { id, label, color, type: "linear" | "spline" | "vertical" | "horizontal", width, points: [{x, y}], strokeDasharray?, labelPosition?: "end" | "start" }.
  - annotatedPoints[]: { x, y, label, showDottedLines, labelPosition?, xLabel?, yLabel? }.
  - arrows[]: { id, from: {x, y}, to: {x, y}, color?, width?, bend?, heads?: "end" | "both" | "none", label? }.
  - panels[] (only for two-panel figures): { id, title, xAxis, yAxis, curves, annotatedPoints, shadedRegions, arrows, textLabels }.
  - panelLinks[]: { id, from: { panel, x, y }, to: { panel, x, y } }.
  `;

const XY: Schema = { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } }, required: ["x", "y"] };

/**
 * The allowed values of the enumerated fields, shared by the Gemini schema
 * (main diagram and side panels) and the OpenRouter JSON schema. "bezier" is
 * left out of curve types on purpose: its middle points are off the curve.
 */
export const CURVE_TYPES = ["linear", "spline", "vertical", "horizontal"];
export const CURVE_LABEL_POSITIONS = ["end", "start"];
export const POINT_LABEL_POSITIONS = ["top", "bottom", "left", "right", "top-right", "top-left", "bottom-right", "bottom-left"];
export const DROP_LINES = ["both", "x", "y", "none"];
export const ARROW_HEADS = ["end", "both", "none"];
export const ARROW_LABEL_SIDES = ["left", "right"];
export const ARROW_STYLES = ["arrow", "brace"];

/**
 * A side panel: the same axes and elements as the main diagram, described
 * leanly (no descriptions: the main schema explains every field) to keep the
 * schema small. The enums are kept, so a side panel is held to the same
 * values as the main one (no "bezier" firm cost curves).
 */
const PANEL_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    title: { type: Type.STRING },
    xAxis: { type: Type.OBJECT, properties: { label: { type: Type.STRING }, min: { type: Type.NUMBER }, max: { type: Type.NUMBER } }, required: ["label", "min", "max"] },
    yAxis: { type: Type.OBJECT, properties: { label: { type: Type.STRING }, min: { type: Type.NUMBER }, max: { type: Type.NUMBER } }, required: ["label", "min", "max"] },
    curves: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING }, label: { type: Type.STRING }, color: { type: Type.STRING }, type: { type: Type.STRING, enum: CURVE_TYPES },
          width: { type: Type.NUMBER }, strokeDasharray: { type: Type.STRING }, labelPosition: { type: Type.STRING, enum: CURVE_LABEL_POSITIONS },
          points: { type: Type.ARRAY, items: XY },
        },
        required: ["id", "label", "color", "type", "points", "width"],
      },
    },
    annotatedPoints: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, label: { type: Type.STRING }, labelPosition: { type: Type.STRING, enum: POINT_LABEL_POSITIONS },
          showDottedLines: { type: Type.BOOLEAN }, xLabel: { type: Type.STRING }, yLabel: { type: Type.STRING },
          dropLines: { type: Type.STRING, enum: DROP_LINES }, hideDot: { type: Type.BOOLEAN },
        },
        required: ["x", "y", "label", "showDottedLines"],
      },
    },
    shadedRegions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { id: { type: Type.STRING }, label: { type: Type.STRING }, color: { type: Type.STRING }, labelPoint: XY, points: { type: Type.ARRAY, items: XY } },
        required: ["id", "label", "color", "points"],
      },
    },
    arrows: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { id: { type: Type.STRING }, from: XY, to: XY, color: { type: Type.STRING }, bend: { type: Type.NUMBER }, heads: { type: Type.STRING, enum: ARROW_HEADS }, label: { type: Type.STRING }, style: { type: Type.STRING, enum: ARROW_STYLES } },
        required: ["id", "from", "to"],
      },
    },
    textLabels: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { id: { type: Type.STRING }, x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, text: { type: Type.STRING } },
        required: ["id", "x", "y", "text"],
      },
    },
  },
  required: ["id", "xAxis", "yAxis", "curves", "annotatedPoints", "shadedRegions"],
};

const LINK_END_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: { panel: { type: Type.INTEGER }, x: { type: Type.NUMBER }, y: { type: Type.NUMBER } },
  required: ["panel", "x", "y"],
};

export const GEMINI_DIAGRAM_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "Title of the economic diagram" },
    summary: { type: Type.STRING, description: "Brief explanation of what the diagram shows" },
    panelTitle: { type: Type.STRING, description: "Two-panel figures only: heading of the left (main) panel, e.g. Market" },
    panels: {
      type: Type.ARRAY,
      description: "Two-panel figures only (market beside firm): the right panel, with its own axes and elements. Omit for a single diagram.",
      items: PANEL_SCHEMA,
    },
    panelLinks: {
      type: Type.ARRAY,
      description: "Dashed lines carrying a shared price from one panel to the other (same y at both ends). panel 0 = the main diagram, 1 = panels[0].",
      items: {
        type: Type.OBJECT,
        properties: { id: { type: Type.STRING }, from: LINK_END_SCHEMA, to: LINK_END_SCHEMA },
        required: ["id", "from", "to"],
      },
    },
    xAxis: {
      type: Type.OBJECT,
      properties: {
        label: { type: Type.STRING, description: "Label for X axis (e.g. Quantity)" },
        min: { type: Type.NUMBER, description: "Always 0 usually" },
        max: { type: Type.NUMBER, description: "Scale maximum, usually 10 or 100" }
      },
      required: ["label", "min", "max"]
    },
    yAxis: {
      type: Type.OBJECT,
      properties: {
        label: { type: Type.STRING, description: "Label for Y axis (e.g. Price)" },
        min: { type: Type.NUMBER },
        max: { type: Type.NUMBER }
      },
      required: ["label", "min", "max"]
    },
    curves: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          label: { type: Type.STRING, description: "Label like D, S, MC, ATC. Use _ for subscript (D_1) and ^ for superscript." },
          color: { type: Type.STRING, description: "Hex code. Use standard colors: Red #ef4444 for Demand/Marginal Benefit, Blue #3b82f6 for Supply/MC, etc." },
          type: { type: Type.STRING, enum: CURVE_TYPES, description: "linear: straight segments through the points (3+ points = kinked). spline: smooth curve through ALL points, for PPC, cost curves, Keynesian AS, Lorenz." },
          width: { type: Type.NUMBER, description: "Stroke width, default 2" },
          strokeDasharray: { type: Type.STRING, description: "Optional, e.g. '5,5' for dashed" },
          labelPosition: { type: Type.STRING, enum: CURVE_LABEL_POSITIONS, description: "Where the label sits, default end" },
          points: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                x: { type: Type.NUMBER },
                y: { type: Type.NUMBER }
              },
              required: ["x", "y"]
            },
            description: "linear: 2 points for a straight line, more for a kinked line. spline: 3 to 6 points the curve passes through, in order."
          }
        },
        required: ["id", "label", "color", "type", "points", "width"]
      }
    },
    annotatedPoints: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          x: { type: Type.NUMBER },
          y: { type: Type.NUMBER },
          label: { type: Type.STRING, description: "e.g. E_1, P^*, Q_0. Use _ for subscript and ^ for superscript." },
          labelPosition: { type: Type.STRING, enum: POINT_LABEL_POSITIONS },
          showDottedLines: { type: Type.BOOLEAN, description: "If true, draws dotted lines to both axes" },
          color: { type: Type.STRING },
          xLabel: { type: Type.STRING, description: "Label on the x axis at the foot of the dotted line, e.g. Q_1, Q_e, Y_1" },
          yLabel: { type: Type.STRING, description: "Label on the y axis at the foot of the dotted line, e.g. P_1, P_e, PL_1" },
          dropLines: { type: Type.STRING, enum: DROP_LINES, description: "Which dotted lines: x = only down to the x axis (e.g. Y_f under LRAS), y = only across to the y axis" },
          hideDot: { type: Type.BOOLEAN, description: "true = no dot, just the labels and dotted lines" }
        },
        required: ["x", "y", "label", "showDottedLines"]
      }
    },
    arrows: {
      type: Type.ARRAY,
      description: "Arrows, above all to show a curve shifting (from the old curve to the new one).",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          from: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } }, required: ["x", "y"] },
          to: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } }, required: ["x", "y"] },
          color: { type: Type.STRING, description: "Hex, default #111827" },
          width: { type: Type.NUMBER, description: "Default 1.5" },
          bend: { type: Type.NUMBER, description: "0 = straight; about 0.25 = curved (sign picks the side)" },
          heads: { type: Type.STRING, enum: ARROW_HEADS },
          label: { type: Type.STRING },
          labelSide: { type: Type.STRING, enum: ARROW_LABEL_SIDES, description: "Side of the label relative to the from-to direction" },
          style: { type: Type.STRING, enum: ARROW_STYLES, description: "brace = a curly bracket marking a gap (output gap, external cost)" }
        },
        required: ["id", "from", "to"]
      }
    },
    textLabels: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          x: { type: Type.NUMBER },
          y: { type: Type.NUMBER },
          text: { type: Type.STRING },
          fontSize: { type: Type.NUMBER },
          color: { type: Type.STRING }
        },
        required: ["id", "x", "y", "text"]
      }
    },
    showAxes: { type: Type.BOOLEAN, description: "Omit (or true) for graphs. false only for flowcharts such as the circular flow of income." },
    shadedRegions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          label: { type: Type.STRING, description: "Label for the area (e.g. DWL, CS, PS)" },
          color: { type: Type.STRING, description: "RGBA color string, e.g., 'rgba(239, 68, 68, 0.2)'" },
          labelPoint: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } }, required: ["x", "y"], description: "Optional label position; default is the centre of the area" },
          points: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                x: { type: Type.NUMBER },
                y: { type: Type.NUMBER }
              },
              required: ["x", "y"]
            },
            description: "Ordered vertices of the polygon to fill."
          }
        },
        required: ["id", "label", "color", "points"]
      }
    }
  },
  required: ["title", "xAxis", "yAxis", "curves", "annotatedPoints", "shadedRegions", "summary"]
};

export function buildHistoryContext(history: string[]): string {
  return history.length > 0
    ? `Previous context:\n${history.join("\n")}\n\nCurrent Request:`
    : "Request:";
}

/**
 * Runtime shape check for a model-produced diagram, shared by every provider
 * through normalizeDiagram (hosted `api/generate`, and services/ai.ts for
 * every provider's result on the client: hosted, BYOK Gemini, OpenRouter).
 *
 * A response-schema request is a strong hint, not a guarantee: OpenRouter has no
 * schema at all, and even Gemini can return a truncated or partial object. The
 * renderer reads `curves[].points[].x` and scales by `xAxis.max - xAxis.min`
 * without guarding, so a missing array or a non-finite bound throws or produces
 * NaN geometry rather than a usable error. Checking the axis objects alone (the
 * previous test) let all of that through.
 *
 * Returns null when valid, or a short reason for logging.
 */
export function diagramShapeError(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "not an object";
  const d = value as Record<string, unknown>;

  for (const key of ["title", "summary"] as const) {
    if (typeof d[key] !== "string") return `${key} is not a string`;
  }

  const main = panelShapeError(d);
  if (main) return main;

  // Side panels (a market beside a firm) are checked like the main diagram.
  if (d.panels !== undefined) {
    if (!Array.isArray(d.panels)) return "panels is not an array";
    for (let i = 0; i < d.panels.length; i++) {
      const p = d.panels[i] as unknown;
      if (!p || typeof p !== "object" || Array.isArray(p)) return `panels[${i}] is not an object`;
      const err = panelShapeError(p as Record<string, unknown>);
      if (err) return `panels[${i}]: ${err}`;
    }
  }
  // Links are drawn only when both ends point at a panel, so a bad one is
  // skipped rather than failing the whole diagram.
  if (d.panelLinks !== undefined && !Array.isArray(d.panelLinks)) return "panelLinks is not an array";

  return null;
}

/** The axes and element lists of one diagram (the main one or a side panel). */
function panelShapeError(d: Record<string, unknown>): string | null {
  for (const key of ["xAxis", "yAxis"] as const) {
    const axis = d[key];
    if (!axis || typeof axis !== "object" || Array.isArray(axis)) return `${key} is missing`;
    const a = axis as Record<string, unknown>;
    if (typeof a.label !== "string") return `${key}.label is not a string`;
    if (typeof a.min !== "number" || !Number.isFinite(a.min)) return `${key}.min is not finite`;
    if (typeof a.max !== "number" || !Number.isFinite(a.max)) return `${key}.max is not finite`;
    // Equal bounds would make the renderer divide by a zero-width range.
    if (a.max <= a.min) return `${key}.max is not greater than ${key}.min`;
  }

  for (const key of ["curves", "annotatedPoints", "shadedRegions"] as const) {
    if (!Array.isArray(d[key])) return `${key} is not an array`;
  }

  const hasFinitePoints = (points: unknown): boolean =>
    Array.isArray(points) &&
    points.every(
      (p) =>
        !!p &&
        typeof p === "object" &&
        Number.isFinite((p as { x?: unknown }).x as number) &&
        Number.isFinite((p as { y?: unknown }).y as number),
    );

  for (const curve of d.curves as unknown[]) {
    if (!curve || typeof curve !== "object") return "a curve is not an object";
    const c = curve as Record<string, unknown>;
    // A curve with no usable geometry renders as nothing at best and throws at
    // worst, so treat it as a failed generation rather than a blank diagram.
    if (!hasFinitePoints(c.points) || (c.points as unknown[]).length < 2) {
      return "a curve has fewer than two finite points";
    }
  }

  for (const region of d.shadedRegions as unknown[]) {
    if (!region || typeof region !== "object") return "a shaded region is not an object";
    if (!hasFinitePoints((region as Record<string, unknown>).points)) {
      return "a shaded region has non-finite points";
    }
  }

  for (const point of d.annotatedPoints as unknown[]) {
    if (!point || typeof point !== "object") return "an annotated point is not an object";
    const p = point as Record<string, unknown>;
    if (!Number.isFinite(p.x as number) || !Number.isFinite(p.y as number)) {
      return "an annotated point has non-finite coordinates";
    }
  }

  // Optional collections: absent is fine, but when present they must be usable.
  if (d.arrows !== undefined) {
    if (!Array.isArray(d.arrows)) return "arrows is not an array";
    for (const arrow of d.arrows as unknown[]) {
      if (!arrow || typeof arrow !== "object") return "an arrow is not an object";
      const a = arrow as Record<string, unknown>;
      if (!hasFinitePoints([a.from, a.to])) return "an arrow has non-finite end points";
    }
  }
  if (d.textLabels !== undefined) {
    if (!Array.isArray(d.textLabels)) return "textLabels is not an array";
    if (!hasFinitePoints(d.textLabels)) return "a text label has non-finite coordinates";
  }

  return null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Drops null-valued keys everywhere (strict JSON schemas send null for an absent optional field). */
function dropNulls(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(dropNulls);
  if (!isRecord(v)) return v;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v)) if (val !== null) out[k] = dropNulls(val);
  return out;
}

/**
 * A text field as a string: numbers and booleans are written out ("xLabel": 45
 * becomes "45"), anything else becomes `fallback` (or the key is removed when
 * there is none). The layout code calls string methods on these.
 */
function textField(o: Record<string, unknown>, key: string, fallback?: string) {
  const v = o[key];
  if (typeof v === "string") return;
  if (typeof v === "number" || typeof v === "boolean") o[key] = String(v);
  else if (fallback !== undefined) o[key] = fallback;
  else delete o[key];
}

function normalizePanel(p: Record<string, unknown>) {
  for (const c of p.curves as Record<string, unknown>[]) textField(c, "label", "");
  for (const r of p.shadedRegions as Record<string, unknown>[]) textField(r, "label", "");
  for (const a of p.annotatedPoints as Record<string, unknown>[]) {
    textField(a, "label", "");
    textField(a, "xLabel");
    textField(a, "yLabel");
  }
  for (const t of (p.textLabels ?? []) as Record<string, unknown>[]) textField(t, "text", "");
  for (const a of (p.arrows ?? []) as Record<string, unknown>[]) textField(a, "label");
}

/**
 * The one gate every model-produced diagram passes before it reaches the
 * editor, whichever provider made it (hosted, BYOK Gemini, OpenRouter).
 * Rejects what cannot be drawn (diagramShapeError) and repairs what can:
 * null optional fields are dropped, non-string labels are made strings, and
 * panel links whose ends do not point at a panel are removed, since the
 * editing code reads them without checks. A well-formed diagram comes back
 * unchanged. Never mutates its input.
 */
export function normalizeDiagram(value: unknown): { diagram: DiagramData; error: null } | { diagram: null; error: string } {
  const d = dropNulls(value);
  const error = diagramShapeError(d);
  if (error) return { diagram: null, error };
  const out = d as Record<string, unknown>;

  textField(out, "panelTitle");
  normalizePanel(out);
  if (Array.isArray(out.panels)) {
    for (const p of out.panels as Record<string, unknown>[]) {
      textField(p, "title");
      normalizePanel(p);
    }
    if (!out.panels.length) delete out.panels;
  }

  if (Array.isArray(out.panelLinks)) {
    const panels = 1 + (Array.isArray(out.panels) ? out.panels.length : 0);
    const end = (e: unknown) =>
      isRecord(e) && Number.isInteger(e.panel) && (e.panel as number) >= 0 && (e.panel as number) < panels &&
      Number.isFinite(e.x) && Number.isFinite(e.y);
    const links = out.panelLinks.filter(l => isRecord(l) && end(l.from) && end(l.to));
    if (links.length) out.panelLinks = links;
    else delete out.panelLinks;
  }
  if (out.panelLayout !== undefined && out.panelLayout !== "row" && out.panelLayout !== "column") delete out.panelLayout;

  return { diagram: out as unknown as DiagramData, error: null };
}
