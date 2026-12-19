import type { AiProvider } from './provider.js';

/**
 * MOCK provider — returns fixed, clearly-fake data so the app can be developed
 * without a Gemini key. Every response carries source "mock" and the app shows a
 * "Demo AI data" banner. Mock output must never be used as evaluation evidence.
 */
export class MockProvider implements AiProvider {
  readonly name = 'mock' as const;
  readonly model = 'mock-v1';

  async recognize() {
    return JSON.stringify({
      items: [
        { name: 'tomato', category: 'vegetables', confidence: 0.9 },
        { name: 'spinach', category: 'vegetables', confidence: 0.8 },
        { name: 'milk', category: 'dairy', confidence: 0.7 },
      ],
    });
  }

  async generate(prompt: string) {
    // Use the ingredient names listed in the prompt so the demo flow is coherent.
    const block = prompt.split('Available ingredients:')[1]?.split('\n\n')[0] ?? '';
    const names = [...block.matchAll(/^- (.+?) \(/gm)].map((m) => m[1]!).slice(0, 3);
    const main = names.length ? names : ['tomato'];
    return JSON.stringify({
      recipes: [
        {
          title: `Demo stir-fry with ${main.join(', ')}`,
          rationale: `Demo data: uses ${main[0]} which you have on hand.`,
          estimatedMinutes: 20,
          servings: 2,
          ingredients: [
            ...main.map((n) => ({ name: n, quantity: '1 portion', fromInventory: true })),
            { name: 'garlic', quantity: '2 cloves', fromInventory: false },
            { name: 'olive oil', quantity: '1 tbsp', fromInventory: false },
          ],
          usesInventory: main,
          usesExpiring: main.slice(0, 1),
          missingIngredients: ['garlic', 'olive oil'],
          substitutions: [{ ingredient: 'olive oil', substitute: 'any vegetable oil' }],
          steps: ['Wash and chop the ingredients.', 'Heat oil, add garlic, then the rest.', 'Cook 8–10 minutes and season to taste.'],
        },
      ],
    });
  }
}
