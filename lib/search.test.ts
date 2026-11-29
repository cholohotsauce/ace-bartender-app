import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cocktails } from './cocktails.ts'
import { createSearch, editDistance } from './search.ts'

const search = createSearch(cocktails)
const names = (q: string) => search(q).map((m) => m.cocktail.name)

test('a name prefix ranks first', () => {
  assert.deepEqual(names('neg').slice(0, 2), ['Negroni', 'Negroni Bianco'])
})

test('"El" is skipped, so "vuelve" finds El Vuelve a la Vida', () => {
  assert.equal(names('vuelve')[0], 'El Vuelve a la Vida 231')
})

test('typos still find the drink', () => {
  assert.equal(names('negorni')[0], 'Negroni')
  assert.equal(names('margarta')[0], 'Margarita')
  assert.equal(names('penicilin')[0], 'Penicillin')
})

test('typo matches hide when something is spelled right', () => {
  assert.ok(search('gin').every((m) => !m.fuzzy))
})

test('nicknames', () => {
  assert.equal(names('OF')[0], 'Old Fashioned')
  assert.equal(names('marg')[0], 'Margarita')
  assert.equal(names('emt')[0], 'Espresso Martini')
})

test('ingredients find drinks and say which ingredient matched', () => {
  const aperol = search('aperol')
  assert.deepEqual(aperol.map((m) => m.cocktail.name).sort(), ['Aperol Spritz', 'Naked and Famous', 'Paper Plane'])
  const plane = aperol.find((m) => m.cocktail.name === 'Paper Plane')
  assert.equal(plane?.via, '0.75 oz Aperol')
})

test('ingredient words match from their start, so "neg" skips vinegar', () => {
  assert.ok(!names('neg').includes('El Guce'))
})

test('several words mix name and ingredients', () => {
  assert.equal(names('negroni bianco')[0], 'Negroni Bianco')
  const both = names('aperol lemon')
  assert.deepEqual(both, ['Paper Plane'])
  assert.ok(!names('yellow chartreuse').includes('Last Word'), 'green Chartreuse is not yellow')
})

test('no match returns nothing', () => {
  assert.deepEqual(names('zzzz'), [])
  assert.deepEqual(names('   '), [])
})

test('edit distance counts a swap as one edit', () => {
  assert.equal(editDistance('negorni', 'negroni'), 1)
  assert.equal(editDistance('abc', 'abc'), 0)
  assert.equal(editDistance('abc', 'xyz'), 3)
})
