// Search tuned for a lookup mid-shift: it ranks by name first, forgives a typo, knows the
// nicknames people say at the bar, and finds drinks by what goes in them.
import type { Cocktail } from './cocktails.ts'

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** What people call a drink → the start of its name on the menu. */
export const NICKNAMES: Record<string, string> = {
  of: 'old fashioned',
  oldie: 'old fashioned',
  marg: 'margarita',
  margs: 'margarita',
  pen: 'penicillin',
  penny: 'penicillin',
  emt: 'espresso martini',
  'espresso tini': 'espresso martini',
  tini: 'martini',
  spritz: 'aperol spritz',
  '75': 'french 75',
  'f75': 'french 75',
  caesar: 'ace caesar',
  blvd: 'boulevardier',
  zubron: 'el zubron',
}

export type Match = {
  cocktail: Cocktail
  /** Lower is better. */
  rank: number
  /** The ingredient that matched, when the drink was found by what's in it. */
  via?: string
  /** True when the match needed a typo to be forgiven. */
  fuzzy?: boolean
}

/** Edit distance where swapping two neighbouring letters counts as one edit ("negorni" → "negroni"). */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      }
    }
  }
  return d[a.length][b.length]
}

function allowedTypos(q: string): number {
  if (q.length < 4) return 0
  if (q.length < 7) return 1
  return 2
}

/** Does the query, with a typo or two, look like the start of this text? */
function fuzzyPrefix(q: string, text: string): boolean {
  const max = allowedTypos(q)
  if (!max) return false
  // Compare against the text cut to the query's length, give or take one letter.
  for (let len = q.length - 1; len <= q.length + 1; len++) {
    if (len < 1 || len > text.length) continue
    if (editDistance(q, text.slice(0, len)) <= max) return true
  }
  return false
}

function words(s: string): string[] {
  return s.split(' ').filter(Boolean)
}

type Indexed = { cocktail: Cocktail; name: string; bare: string; ingredients: string[] }

function index(c: Cocktail): Indexed {
  const name = normalize(c.name)
  return {
    cocktail: c,
    name,
    bare: name.replace(/^el /, ''),
    ingredients: c.ingredients.split(',').map((i) => i.trim()).filter(Boolean),
  }
}

/** Ingredient whose words start with every token, e.g. "yellow ch" → "yellow Chartreuse". */
function ingredientMatch(d: Indexed, tokens: string[]): string | undefined {
  return d.ingredients.find((raw) => {
    const w = words(normalize(raw))
    return tokens.every((t) => w.some((x) => x.startsWith(t)))
  })
}

function rankOne(d: Indexed, query: string): Match | null {
  const { name, bare } = d
  const tokens = words(query)

  if (name.startsWith(query) || bare.startsWith(query)) return { cocktail: d.cocktail, rank: 0 }
  if ((' ' + name).includes(' ' + query)) return { cocktail: d.cocktail, rank: 1 }

  // Several words can mix name and ingredients: "negroni bianco", "aperol lemon".
  if (tokens.length > 1) {
    const nameWords = words(name)
    const leftover = tokens.filter((t) => !nameWords.some((w) => w.startsWith(t)))
    if (leftover.length === 0) return { cocktail: d.cocktail, rank: 1 }
    const all = leftover.every((t) => d.ingredients.some((raw) => words(normalize(raw)).some((w) => w.startsWith(t))))
    if (all) {
      const via = ingredientMatch(d, leftover) ?? d.ingredients.find((raw) => words(normalize(raw)).some((w) => w.startsWith(leftover[0])))
      return { cocktail: d.cocktail, rank: leftover.length === tokens.length ? 3 : 2, via }
    }
  }

  // Ingredients match from the start of a word, so "neg" doesn't find vinegar.
  const via = ingredientMatch(d, tokens)
  if (via) return { cocktail: d.cocktail, rank: 3, via }

  if (fuzzyPrefix(query, bare) || fuzzyPrefix(query, name) || words(bare).some((w) => fuzzyPrefix(query, w))) {
    return { cocktail: d.cocktail, rank: 4, fuzzy: true }
  }
  return null
}

export function createSearch(cocktails: Cocktail[]) {
  const indexed = cocktails.map(index)

  return function search(raw: string): Match[] {
    const query = normalize(raw)
    if (!query) return []
    const nickname = NICKNAMES[query]

    const matches: Match[] = []
    for (const d of indexed) {
      if (nickname && d.name.startsWith(nickname)) {
        matches.push({ cocktail: d.cocktail, rank: -1 })
        continue
      }
      const m = rankOne(d, query)
      if (m) matches.push(m)
    }

    // Typo matches only show up when nothing spelled right does.
    const exact = matches.filter((m) => !m.fuzzy)
    const list = exact.length ? exact : matches
    return list.sort((a, b) => a.rank - b.rank || a.cocktail.name.localeCompare(b.cocktail.name))
  }
}
