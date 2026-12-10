import { DiagramData } from '../types';
import { obfuscateKey, deobfuscateKey } from './keyObfuscation';
import {
    OPENROUTER_SYSTEM_INSTRUCTION, buildHistoryContext,
    CURVE_TYPES, CURVE_LABEL_POSITIONS, POINT_LABEL_POSITIONS, DROP_LINES, ARROW_HEADS, ARROW_LABEL_SIDES, ARROW_STYLES,
} from './diagramPrompt';

const STORAGE_KEY = 'econgraph_openrouter_api_key';
const MODEL_STORAGE_KEY = 'econgraph_openrouter_selected_model';

export function saveOpenRouterApiKey(key: string): void {
    if (!key.trim()) {
        localStorage.removeItem(STORAGE_KEY);
        return;
    }
    localStorage.setItem(STORAGE_KEY, obfuscateKey(key.trim()));
}

export function getOpenRouterApiKey(): string {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return '';
    try {
        return deobfuscateKey(stored);
    } catch {
        return '';
    }
}

export function hasOpenRouterApiKey(): boolean {
    return getOpenRouterApiKey().length > 0;
}

export function clearOpenRouterApiKey(): void {
    localStorage.removeItem(STORAGE_KEY);
}

export interface OpenRouterModelInfo {
    id: string;
    name: string;
    pricing?: { prompt?: string; completion?: string };
    context_length?: number;
    max_output_length?: number;
    supported_features?: string[];
    supported_parameters?: string[];
    // Some OpenRouter responses include an explicit boolean.
    supports_structured_outputs?: boolean;
}

function supportsStructuredOutputs(model: OpenRouterModelInfo): boolean {
    const supportedFeatures = (model.supported_features ?? []).map((s) => s.toLowerCase());
    const supportedParameters = (model.supported_parameters ?? []).map((s) => s.toLowerCase());

    // Only include models that explicitly advertise structured outputs support.
    return (
        model.supports_structured_outputs === true ||
        supportedFeatures.includes('structured_outputs') ||
        supportedParameters.includes('structured_outputs') ||
        supportedParameters.includes('json_schema')
    );
}

export async function fetchOpenRouterModels(): Promise<OpenRouterModelInfo[]> {
    const apiKey = getOpenRouterApiKey();
    if (!apiKey) {
        throw new Error('API key not configured');
    }

    try {
        const response = await fetch('https://openrouter.ai/api/v1/models', {
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch models: ${response.statusText}`);
        }

        const data = (await response.json()) as { data: OpenRouterModelInfo[] };
        const models = data.data || [];

        // Filter for models that support structured outputs.
        const filtered = models.filter(supportsStructuredOutputs);

        return filtered.sort((a, b) => a.name.localeCompare(b.name));
    } catch (error) {
        console.error('Error fetching OpenRouter models:', error);
        throw error;
    }
}

/** The axes and elements of one diagram: the main one, or a side panel. */
const panelContentProperties = {
        xAxis: {
            type: 'object',
            additionalProperties: false,
            properties: {
                label: { type: 'string' },
                min: { type: 'number' },
                max: { type: 'number' },
            },
            required: ['label', 'min', 'max'],
        },
        yAxis: {
            type: 'object',
            additionalProperties: false,
            properties: {
                label: { type: 'string' },
                min: { type: 'number' },
                max: { type: 'number' },
            },
            required: ['label', 'min', 'max'],
        },
        curves: {
            type: 'array',
            items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    color: { type: 'string' },
                    type: { type: 'string', enum: CURVE_TYPES },
                    width: { type: 'number' },
                    strokeDasharray: { type: 'string' },
                    labelPosition: { type: 'string', enum: CURVE_LABEL_POSITIONS },
                    locked: { type: 'boolean' },
                    fontSize: { type: 'number' },
                    points: {
                        type: 'array',
                        items: {
                            type: 'object',
                            additionalProperties: false,
                            properties: {
                                x: { type: 'number' },
                                y: { type: 'number' },
                            },
                            required: ['x', 'y'],
                        },
                    },
                },
                required: ['id', 'label', 'color', 'type', 'width', 'points'],
            },
        },
        annotatedPoints: {
            type: 'array',
            items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    x: { type: 'number' },
                    y: { type: 'number' },
                    label: { type: 'string' },
                    labelPosition: { type: 'string', enum: POINT_LABEL_POSITIONS },
                    showDottedLines: { type: 'boolean' },
                    color: { type: 'string' },
                    linkedCurveIds: { type: 'array', items: { type: 'string' } },
                    fontSize: { type: 'number' },
                    xLabel: { type: 'string' },
                    yLabel: { type: 'string' },
                    dropLines: { type: 'string', enum: DROP_LINES },
                    hideDot: { type: 'boolean' },
                },
                required: ['x', 'y', 'label', 'showDottedLines'],
            },
        },
        arrows: {
            type: 'array',
            items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    id: { type: 'string' },
                    from: {
                        type: 'object',
                        additionalProperties: false,
                        properties: { x: { type: 'number' }, y: { type: 'number' } },
                        required: ['x', 'y'],
                    },
                    to: {
                        type: 'object',
                        additionalProperties: false,
                        properties: { x: { type: 'number' }, y: { type: 'number' } },
                        required: ['x', 'y'],
                    },
                    color: { type: 'string' },
                    width: { type: 'number' },
                    strokeDasharray: { type: 'string' },
                    bend: { type: 'number' },
                    heads: { type: 'string', enum: ARROW_HEADS },
                    label: { type: 'string' },
                    labelSide: { type: 'string', enum: ARROW_LABEL_SIDES },
                    style: { type: 'string', enum: ARROW_STYLES },
                },
                required: ['id', 'from', 'to'],
            },
        },
        showAxes: { type: 'boolean' },
        shadedRegions: {
            type: 'array',
            items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    color: { type: 'string' },
                    linkedPointIds: { type: 'array', items: { type: 'string' } },
                    labelPoint: {
                        type: 'object',
                        additionalProperties: false,
                        properties: { x: { type: 'number' }, y: { type: 'number' } },
                        required: ['x', 'y'],
                    },
                    points: {
                        type: 'array',
                        items: {
                            type: 'object',
                            additionalProperties: false,
                            properties: {
                                x: { type: 'number' },
                                y: { type: 'number' },
                            },
                            required: ['x', 'y'],
                        },
                    },
                },
                required: ['id', 'label', 'color', 'points'],
            },
        },
        textLabels: {
            type: 'array',
            items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    id: { type: 'string' },
                    x: { type: 'number' },
                    y: { type: 'number' },
                    text: { type: 'string' },
                    fontSize: { type: 'number' },
                    color: { type: 'string' },
                    fontWeight: { type: 'string', enum: ['normal', 'bold'] },
                },
                required: ['id', 'x', 'y', 'text'],
            },
        },
} as const;

const linkEndJsonSchema = {
    type: 'object',
    additionalProperties: false,
    properties: { panel: { type: 'integer' }, x: { type: 'number' }, y: { type: 'number' } },
    required: ['panel', 'x', 'y'],
} as const;

const diagramDataJsonSchema = {
    type: 'object',
    additionalProperties: false,
    properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        caption: { type: 'string' },
        ...panelContentProperties,
        // Two-panel figures (market beside firm): the top level is the left panel.
        panelTitle: { type: 'string' },
        panelLayout: { type: 'string', enum: ['row', 'column'] },
        panels: {
            type: 'array',
            items: {
                type: 'object',
                additionalProperties: false,
                properties: { id: { type: 'string' }, title: { type: 'string' }, ...panelContentProperties },
                required: ['id', 'xAxis', 'yAxis', 'curves', 'annotatedPoints', 'shadedRegions'],
            },
        },
        panelLinks: {
            type: 'array',
            items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    id: { type: 'string' },
                    from: linkEndJsonSchema,
                    to: linkEndJsonSchema,
                    color: { type: 'string' },
                    strokeDasharray: { type: 'string' },
                },
                required: ['id', 'from', 'to'],
            },
        },
    },
    required: ['title', 'summary', 'xAxis', 'yAxis', 'curves', 'annotatedPoints', 'shadedRegions'],
} as const;

interface JsonSchema {
    type?: string;
    enum?: readonly string[];
    properties?: Readonly<Record<string, JsonSchema>>;
    required?: readonly string[];
    items?: JsonSchema;
    additionalProperties?: boolean;
    anyOf?: readonly JsonSchema[];
}

/**
 * The schema in the form strict structured outputs require (OpenAI's rules,
 * which OpenRouter passes on): every object lists ALL its properties in
 * `required` and sets additionalProperties false, and an optional property
 * instead accepts null. normalizeDiagram (services/ai.ts) drops those nulls.
 * Sent as written above, with optional properties left out of `required`, a
 * strict provider rejects the schema and the request falls back to plain JSON
 * mode with no schema at all.
 */
function strictSchema(s: JsonSchema): JsonSchema {
    const out: JsonSchema = { ...s };
    if (s.items) out.items = strictSchema(s.items);
    if (s.properties) {
        const required = new Set(s.required ?? []);
        out.properties = Object.fromEntries(Object.entries(s.properties).map(([key, value]) => {
            const strict = strictSchema(value);
            return [key, required.has(key) ? strict : { anyOf: [strict, { type: 'null' }] }];
        }));
        out.required = Object.keys(s.properties);
        out.additionalProperties = false;
    }
    return out;
}

export const STRICT_DIAGRAM_JSON_SCHEMA = strictSchema(diagramDataJsonSchema);

export function saveOpenRouterSelectedModel(modelName: string): void {
    const value = modelName.trim();
    if (!value) {
        localStorage.removeItem(MODEL_STORAGE_KEY);
        return;
    }
    localStorage.setItem(MODEL_STORAGE_KEY, value);
}

export function getOpenRouterSelectedModel(): string {
    return localStorage.getItem(MODEL_STORAGE_KEY) || '';
}

export function clearOpenRouterSelectedModel(): void {
    localStorage.removeItem(MODEL_STORAGE_KEY);
}

function extractJsonCandidate(text: string): string {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) return fenced[1].trim();

    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
        return text.slice(firstBrace, lastBrace + 1).trim();
    }

    return text.trim();
}

export async function generateDiagramDataOpenRouter(prompt: string, history: string[] = []): Promise<DiagramData> {
    const apiKey = getOpenRouterApiKey();
    if (!apiKey) {
        throw new Error('API key not configured. Please add your OpenRouter API key in Settings.');
    }

    const model = getOpenRouterSelectedModel();
    if (!model.trim()) {
        throw new Error('No OpenRouter model selected. Please choose a model in Settings before using OpenRouter.');
    }

    const historyContext = buildHistoryContext(history);
    const systemInstruction = OPENROUTER_SYSTEM_INSTRUCTION;

    const baseBody: any = {
        model,
        temperature: 0.2,
        messages: [
            { role: 'system', content: systemInstruction.trim() },
            { role: 'user', content: `${historyContext} ${prompt}` },
        ],
    };

    const headers: Record<string, string> = {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
    };

    // Optional headers recommended by OpenRouter for rankings.
    try {
        headers['HTTP-Referer'] = window.location.origin;
        headers['X-Title'] = 'IB EconGraph AI';
    } catch {
        // ignore
    }

    const tryRequest = async (body: any) => {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            const text = await response.text().catch(() => '');
            const error = new Error(`OpenRouter request failed (${response.status}): ${text || response.statusText}`);
            (error as any).status = response.status;
            (error as any).raw = text;
            throw error;
        }

        return response.json() as Promise<any>;
    };

    const parseDiagram = (data: any): DiagramData => {
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content === 'object' && content !== null) {
            return content as DiagramData;
        }

        if (typeof content !== 'string' || !content.trim()) {
            throw new Error('OpenRouter returned an unexpected response.');
        }

        const candidate = extractJsonCandidate(content);
        try {
            return JSON.parse(candidate) as DiagramData;
        } catch (error) {
            console.error('OpenRouter JSON parse error:', error, { content });
            throw new Error('Failed to parse model output as JSON. Try again or use a different model.');
        }
    };

    // Prefer Structured Outputs (JSON Schema). If the model/router rejects it, fall back to JSON mode.
    try {
        const data = await tryRequest({
            ...baseBody,
            response_format: {
                type: 'json_schema',
                json_schema: {
                    name: 'diagram_data',
                    strict: true,
                    schema: STRICT_DIAGRAM_JSON_SCHEMA,
                },
            },
        });
        return parseDiagram(data);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const looksLikeStructuredOutputUnsupported = /structured|json_schema|response_format/i.test(message);
        if (!looksLikeStructuredOutputUnsupported) throw error;

        const data = await tryRequest({
            ...baseBody,
            response_format: {
                type: 'json_object',
            },
        });
        return parseDiagram(data);
    }
}
