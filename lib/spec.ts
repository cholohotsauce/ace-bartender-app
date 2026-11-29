// Turns the plain-text recipes in cocktails.ts into structured specs the UI can lay out:
// amounts and names, method, glass shape, spirits, a colour per drink, and the bands of the ratio glass.
import type { Cocktail } from './cocktails.ts'

export type Ingredient = {
  /** The amount as written ("0.75 oz", "3 dashes", "Dash"), or "" when there is none. */
  amount: string
  name: string
  /** Volume in ounces when the amount is measurable, used for the ratio glass. */
  oz: number | null
}

export type Method = 'Shake' | 'Stir' | 'Build'
export type GlassKind = 'rocks' | 'coupe' | 'highball' | 'flute' | 'wine'
export type Spirit = 'Gin' | 'Whisky' | 'Agave' | 'Rum' | 'Brandy' | 'Vodka' | 'Bubbles'

export type Band = { color: string; oz: number; name: string }

export type Spec = {
  name: string
  ingredients: Ingredient[]
  steps: string[]
  method: Method
  glass: GlassKind
  glassLabel: string
  garnish: string
  spirits: Spirit[]
  /** Bands for the ratio glass, top to bottom, measured ingredients only. */
  bands: Band[]
  /** The drink's accent colour, from its most colourful ingredient. */
  tint: string
  /** One line in bartender shorthand: "1 gin · 1 Campari · 1 red vermouth". */
  shorthand: string
}

/* ---------------- ingredients ---------------- */

const NUMBER = String.raw`(?:\d+(?:[./]\d+)?|\.\d+)` // 1, 1.5, 3/4, .75
const UNIT = String.raw`oz|ml|dashes|dash|drops|drop|barspoons|barspoon|bsp|tsp|shots?`
const AMOUNT_RE = new RegExp(
  String.raw`^(${NUMBER}(?:\s*(?:-|or|to)\s*${NUMBER})?(?:\s*(?:${UNIT}))?)\s+(?:of\s+)?(.+)$`,
  'i',
)
const WORD_AMOUNT_RE = /^((?:hearty |large )?(?:dash|splash|full dropper|half dropper|barspoon|pinch|nip)|top(?= ))\s+(?:of\s+)?(.+)$/i

function toNumber(s: string): number {
  if (s.includes('/')) {
    const [a, b] = s.split('/').map(Number)
    return b ? a / b : NaN
  }
  return Number(s)
}

/** Ounces for a written amount. Ranges use the first number ("0.75 - 1 oz" → 0.75). */
export function amountToOz(amount: string): number | null {
  const m = amount.match(new RegExp(String.raw`^(${NUMBER})(?:\s*(?:-|or|to)\s*${NUMBER})?\s*(\w+)?$`, 'i'))
  if (!m) return null
  const n = toNumber(m[1])
  if (!Number.isFinite(n)) return null
  const unit = (m[2] ?? '').toLowerCase()
  if (unit === 'oz') return n
  if (unit === 'ml') return n / 30
  if (unit === 'shot' || unit === 'shots') return n
  return null
}

export function parseIngredient(raw: string): Ingredient {
  const s = raw.trim()
  const m = s.match(AMOUNT_RE) ?? s.match(WORD_AMOUNT_RE)
  if (!m) return { amount: '', name: s, oz: null }
  const amount = m[1]
  return { amount, name: m[2], oz: amountToOz(amount) }
}

export function splitIngredients(ingredients: string): Ingredient[] {
  return ingredients
    .split(',')
    .map((i) => i.trim())
    .filter(Boolean)
    .map(parseIngredient)
}

export function splitSteps(instructions: string): string[] {
  return instructions
    .split(/(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/* ---------------- method, glass, spirits ---------------- */

export function methodOf(instructions: string): Method {
  const s = instructions.toLowerCase()
  if (s.includes('shake')) return 'Shake'
  // "Build over ice. … Stir gently." is built: whichever word comes first wins.
  const stir = s.indexOf('stir')
  const build = s.indexOf('build')
  if (stir >= 0 && (build < 0 || stir < build)) return 'Stir'
  return 'Build'
}

export function glassOf(glassware = ''): GlassKind {
  const g = glassware.toLowerCase()
  if (/coupe|nick/.test(g)) return 'coupe'
  if (/flute/.test(g)) return 'flute'
  if (/wine/.test(g)) return 'wine'
  if (/highball|collins|pint|tiki/.test(g)) return 'highball'
  return 'rocks'
}

const SPIRIT_PATTERNS: { label: Spirit; pattern: RegExp; includeMethod?: boolean }[] = [
  { label: 'Gin', pattern: /\bgin\b/ },
  { label: 'Whisky', pattern: /bourbon|\brye\b|scotch|whisk|lot 40/ },
  { label: 'Agave', pattern: /tequila|mezcal/ },
  { label: 'Rum', pattern: /\brum\b/ },
  { label: 'Brandy', pattern: /cognac|(?<!apricot )brandy/ },
  { label: 'Vodka', pattern: /vodka/ },
  { label: 'Bubbles', pattern: /prosecco|champagne|sparkling/, includeMethod: true },
]
export const SPIRITS: Spirit[] = SPIRIT_PATTERNS.map((s) => s.label)

export function spiritsOf(c: Cocktail): Spirit[] {
  const ingredients = c.ingredients.toLowerCase()
  const all = `${ingredients} ${c.instructions.toLowerCase()}`
  return SPIRIT_PATTERNS.filter((s) => s.pattern.test(s.includeMethod ? all : ingredients)).map((s) => s.label)
}

/* ---------------- colour ---------------- */

// First match wins, so specific names come before general ones ("bitter bianco" before "bitter").
const COLORS: [RegExp, string][] = [
  [/campari/, '#c4201a'],
  [/aperol/, '#f06a1d'],
  [/bitter bianco|lillet|cocchi|vermouth bianco|white port/, '#e8d58a'],
  [/red vermouth|sweet vermouth|\bport\b/, '#7a1b16'],
  [/dry vermouth/, '#ece6c6'],
  [/green chartreuse/, '#7fb33d'],
  [/yellow chartreuse|benedictine|licor 43|st\.? germain|chamomile/, '#e6c84a'],
  [/violette/, '#9a84c9'],
  [/chambord/, '#7d1d3f'],
  [/espresso|coffee|cacao|fernet|averna|montenegro|amaro|cynar|becherovka/, '#4a2616'],
  [/cream|egg/, '#f1e6cf'],
  [/bourbon|rye|scotch|whisk|brandy|cognac|dark rum|reposado|frangelico|amaretto|krupnik|apricot/, '#b8672a'],
  [/lime|cucumber|mint|cilantro/, '#c9e07a'],
  [/lemon|pear|pineapple/, '#f1e48a'],
  [/orange juice/, '#f5a623'],
  [/curacao|cointreau|triple sec/, '#f3c776'],
  [/pickle/, '#cfd68a'],
  [/prosecco|champagne|sake/, '#efe6b8'],
  [/honey|agave syrup|demerara|ginger|toffee|cardamom/, '#d9a441'],
  [/mix/, '#e48a3a'],
  [/bitters|worcestershire/, '#5a2212'],
]
const CLEAR = '#e9e4d6'

export function colorOf(name: string): string {
  const n = name.toLowerCase()
  for (const [re, c] of COLORS) if (re.test(n)) return c
  return CLEAR
}

function chroma(hex: string): number {
  const v = parseInt(hex.slice(1), 16)
  const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255
}

/** Brass, the app's accent, for drinks with nothing colourful in them. */
export const DEFAULT_TINT = '#e0a943'

/* ---------------- shorthand ---------------- */

const FRACTIONS: Record<number, string> = { 25: '¼', 50: '½', 75: '¾' }

/** "0.75 oz" → "¾", "1.25 oz" → "1¼", "3/4 oz" → "¾", "3 dashes" → "3 ds". */
export function shortAmount(amount: string): string {
  const a = amount.trim()
  const m = a.match(/^(\d+(?:[./]\d+)?|\.\d+)(?:\s*oz)?$/i)
  if (m) {
    const n = toNumber(m[1])
    const whole = Math.floor(n)
    const rest = Math.round((n - whole) * 100)
    if (rest === 0) return String(whole)
    const f = FRACTIONS[rest]
    if (f) return whole ? `${whole}${f}` : f
    return String(n)
  }
  return a
    .replace(/\bdashes\b|\bdash\b/i, 'ds')
    .replace(/\bdrops\b|\bdrop\b/i, 'dr')
    .replace(/\s*oz$/i, '')
}

/** Amounts for the full recipe: fractions the way specs are written, units kept ("0.75 oz" → "¾ oz"). */
export function displayAmount(amount: string): string {
  const m = amount.trim().match(/^(\d+(?:[./]\d+)?|\.\d+)\s*oz$/i)
  return m ? `${shortAmount(m[1])} oz` : amount
}

function shortName(name: string): string {
  return name
    .replace(/\s*\(.*?\)/g, '')
    .replace(/\b(lemon|lime|orange|grapefruit|pineapple) juice\b/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/* ---------------- spec ---------------- */

export function specOf(c: Cocktail): Spec {
  const ingredients = splitIngredients(c.ingredients)
  const bands: Band[] = ingredients
    .filter((i) => i.oz && i.oz > 0)
    .map((i) => ({ color: colorOf(i.name), oz: i.oz as number, name: i.name }))

  // The tint is the most colourful ingredient, weighted by how much of it goes in.
  let tint = DEFAULT_TINT
  let best = 0.25
  for (const i of ingredients) {
    const color = colorOf(i.name)
    const score = chroma(color) * Math.min(1.5, i.oz ?? 0.15)
    if (score > best) {
      best = score
      tint = color
    }
  }

  const shorthand = ingredients
    .map((i) => (i.amount ? `${shortAmount(i.amount)} ${shortName(i.name)}` : shortName(i.name)))
    .join(' · ')

  return {
    name: c.name,
    ingredients,
    steps: splitSteps(c.instructions),
    method: methodOf(c.instructions),
    glass: glassOf(c.glassware),
    glassLabel: c.glassware ?? '',
    garnish: c.garnish && c.garnish !== 'None' ? c.garnish : '',
    spirits: spiritsOf(c),
    bands,
    tint,
    shorthand,
  }
}
