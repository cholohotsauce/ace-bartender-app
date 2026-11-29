// Checks and tidies what someone typed into the recipe editor before it's saved,
// and describes what changed between two versions of a drink for the history list.
import type { Cocktail } from './cocktails.ts'

export type DrinkFields = {
  name: string
  /** One ingredient per line in the editor. */
  ingredients: string[]
  instructions: string
  glassware: string
  garnish: string
}

export type FieldErrors = Partial<Record<keyof DrinkFields, string>>

const MAX = { name: 60, ingredient: 120, ingredients: 20, instructions: 600, glassware: 60, garnish: 80 }

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Cleans up the raw form values. Commas inside an ingredient become " / " because the menu format splits on commas. */
export function normalizeFields(raw: { name?: unknown; ingredients?: unknown; instructions?: unknown; glassware?: unknown; garnish?: unknown }): DrinkFields {
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  return {
    name: tidy(str(raw.name)),
    ingredients: str(raw.ingredients)
      .split(/\r?\n/)
      .map((line) => tidy(line.replace(/,/g, ' / ')))
      .filter(Boolean),
    instructions: tidy(str(raw.instructions)),
    glassware: tidy(str(raw.glassware)),
    garnish: tidy(str(raw.garnish)),
  }
}

/** Errors to show next to each field, or an empty object when the drink can be saved. */
export function validateFields(f: DrinkFields, takenNames: string[] = []): FieldErrors {
  const e: FieldErrors = {}
  if (!f.name) e.name = 'Give the drink a name.'
  else if (f.name.length > MAX.name) e.name = `Keep the name under ${MAX.name} characters.`
  else if (takenNames.some((n) => n.toLowerCase() === f.name.toLowerCase())) e.name = 'Another drink already has this name.'

  if (!f.ingredients.length) e.ingredients = 'Add at least one ingredient, one per line.'
  else if (f.ingredients.length > MAX.ingredients) e.ingredients = `That's more than ${MAX.ingredients} ingredients.`
  else if (f.ingredients.some((i) => i.length > MAX.ingredient)) e.ingredients = `Keep each ingredient under ${MAX.ingredient} characters.`

  if (!f.instructions) e.instructions = 'Add the method, for example “Stir. Serve over a big cube.”'
  else if (f.instructions.length > MAX.instructions) e.instructions = `Keep the method under ${MAX.instructions} characters.`

  if (f.glassware.length > MAX.glassware) e.glassware = `Keep the glass under ${MAX.glassware} characters.`
  if (f.garnish.length > MAX.garnish) e.garnish = `Keep the garnish under ${MAX.garnish} characters.`
  return e
}

/** The menu's format: ingredients as one comma-separated line, empty optional fields left out. */
export function toCocktail(f: DrinkFields): Cocktail {
  return {
    name: f.name,
    ingredients: f.ingredients.join(', '),
    instructions: f.instructions,
    ...(f.glassware ? { glassware: f.glassware } : {}),
    ...(f.garnish ? { garnish: f.garnish } : {}),
  }
}

export function fromCocktail(c: Cocktail): DrinkFields {
  return {
    name: c.name,
    ingredients: c.ingredients.split(',').map((i) => i.trim()).filter(Boolean),
    instructions: c.instructions,
    glassware: c.glassware ?? '',
    garnish: c.garnish ?? '',
  }
}

const LABELS: Record<keyof DrinkFields, string> = {
  name: 'name',
  ingredients: 'ingredients',
  instructions: 'method',
  glassware: 'glass',
  garnish: 'garnish',
}

/** Which fields differ, in plain words: ["ingredients", "garnish"]. */
export function changedFields(before: Cocktail | null, after: Cocktail): string[] {
  if (!before) return []
  const a = fromCocktail(before)
  const b = fromCocktail(after)
  return (Object.keys(LABELS) as (keyof DrinkFields)[])
    .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
    .map((k) => LABELS[k])
}
