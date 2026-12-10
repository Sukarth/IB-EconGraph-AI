import { getAIProvider } from './aiProvider';
import { generateDiagramData as generateDiagramDataGemini, hasApiKey as hasGeminiApiKey } from './gemini';
import { generateDiagramDataOpenRouter, hasOpenRouterApiKey } from './openrouter';
import { generateDiagramDataHosted } from './hostedAi';
import { normalizeDiagram } from './diagramPrompt';
import { DiagramData } from '../types';

/**
 * Whether the current BYOK provider has a key configured. For the hosted
 * provider this is always true — availability is decided by auth/entitlement
 * state, which callers check via `useAuth()` (see aiIsReady in App).
 */
export function hasApiKey(): boolean {
    const provider = getAIProvider();
    if (provider === 'hosted') return true;
    return provider === 'openrouter' ? hasOpenRouterApiKey() : hasGeminiApiKey();
}

export async function generateDiagramData(prompt: string, history: string[] = []): Promise<DiagramData> {
    const provider = getAIProvider();
    const raw = provider === 'hosted'
        ? await generateDiagramDataHosted(prompt, history)
        : provider === 'openrouter'
            ? await generateDiagramDataOpenRouter(prompt, history)
            : await generateDiagramDataGemini(prompt, history);
    // Every provider's result goes through the same check and clean-up before
    // it is stored or drawn. A response schema is a hint, not a guarantee (and
    // an OpenRouter model may ignore it or fall back to plain JSON mode).
    const result = normalizeDiagram(raw);
    if (result.error !== null) {
        console.error(`${provider} AI: unusable diagram (${result.error})`);
        throw new Error('The AI returned an incomplete diagram. Please try again, or use a different model.');
    }
    return result.diagram;
}
