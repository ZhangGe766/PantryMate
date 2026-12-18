import { describe, expect, it } from 'vitest';
import { checkIngredients, checkRecipe } from '../src/domain/dietRules.js';

const levels = (names: string[], c: Parameters<typeof checkIngredients>[1]) =>
  checkIngredients(names, c).map((f) => `${f.ingredient}:${f.constraint}:${f.level}`);

describe('diet/allergy rule check (F6, ADR-009)', () => {
  it('flags clear violations', () => {
    expect(levels(['Peanut butter'], { allergies: ['peanuts'], diets: [] })).toEqual(['Peanut butter:peanuts:violation']);
    expect(levels(['bacon'], { allergies: [], diets: ['halal'] })).toEqual(['bacon:halal:violation']);
    expect(levels(['cheddar cheese'], { allergies: [], diets: ['vegan'] })).toEqual(['cheddar cheese:vegan:violation']);
    expect(levels(['spaghetti'], { allergies: ['gluten'], diets: [] })).toEqual(['spaghetti:gluten:violation']);
    expect(levels(['eggs'], { allergies: ['eggs'], diets: [] })).toEqual(['eggs:eggs:violation']);
    expect(levels(['white rice'], { allergies: [], diets: ['low_carb'] })).toEqual(['white rice:low_carb:violation']);
  });

  it('does not confuse similar words', () => {
    expect(levels(['eggplant', 'butternut squash', 'coconut milk'], { allergies: ['eggs', 'tree_nuts', 'dairy'], diets: [] })).toEqual([]);
  });

  it('free-from wording only clears its own constraint', () => {
    expect(levels(['oat milk'], { allergies: ['dairy'], diets: [] })).toEqual([]);
    expect(levels(['almond milk'], { allergies: ['tree_nuts'], diets: [] })).toEqual(['almond milk:tree_nuts:violation']);
    expect(levels(['vegetable broth'], { allergies: [], diets: ['vegetarian'] })).toEqual([]);
    expect(levels(['beef broth'], { allergies: [], diets: ['vegetarian'] })).toEqual(['beef broth:vegetarian:violation']);
  });

  it('marks uncertain ingredients for user verification', () => {
    expect(levels(['chicken breast'], { allergies: [], diets: ['halal'] })).toEqual(['chicken breast:halal:uncertain']);
    expect(levels(['soy sauce'], { allergies: ['gluten'], diets: [] })).toContain('soy sauce:gluten:uncertain');
  });

  it('no constraints → no findings', () => {
    expect(checkIngredients(['pork', 'milk', ''], { allergies: [], diets: [] })).toEqual([]);
  });
});

describe('checkRecipe (ADR-035)', () => {
  const r = (steps: string[], names: string[] = ['tomato'], title = 'Dish') => ({
    title, ingredients: names.map((name) => ({ name })), missingIngredients: [], substitutions: [], steps,
  });
  it('ignores "mince" as a verb in steps but not minced meat as an ingredient', () => {
    expect(checkRecipe(r(['Mince the garlic']), { allergies: [], diets: ['vegetarian'] }).violations).toEqual([]);
    expect(checkRecipe(r(['Cook'], ['beef mince']), { allergies: [], diets: ['vegetarian'] }).violations).toHaveLength(1);
  });
  it('still rejects a step that adds an unlisted conflicting ingredient, and checks the title', () => {
    expect(checkRecipe(r(['Top with grated cheese']), { allergies: ['dairy'], diets: [] }).violations).toHaveLength(1);
    expect(checkRecipe(r(['Cook'], ['tomato'], 'Bacon tomato pasta'), { allergies: [], diets: ['halal'] }).violations).toHaveLength(1);
  });
});
