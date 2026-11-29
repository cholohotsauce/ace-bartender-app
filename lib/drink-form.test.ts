import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changedFields, fromCocktail, normalizeFields, toCocktail, validateFields } from './drink-form.ts'

test('normalizes the form: trims, drops blank lines, keeps commas out of ingredients', () => {
  const f = normalizeFields({
    name: '  Negroni   Sbagliato ',
    ingredients: '1 oz Campari\n\n 1 oz red vermouth \r\nTop prosecco, chilled',
    instructions: ' Build.  Top with prosecco. ',
    glassware: 'Rocks Glass',
    garnish: '',
  })
  assert.deepEqual(f, {
    name: 'Negroni Sbagliato',
    ingredients: ['1 oz Campari', '1 oz red vermouth', 'Top prosecco / chilled'],
    instructions: 'Build. Top with prosecco.',
    glassware: 'Rocks Glass',
    garnish: '',
  })
})

test('missing values come back as empty, not undefined', () => {
  assert.deepEqual(normalizeFields({}), { name: '', ingredients: [], instructions: '', glassware: '', garnish: '' })
  assert.deepEqual(normalizeFields({ name: 42 }).name, '')
})

test('validation asks for name, ingredients and method', () => {
  const e = validateFields(normalizeFields({}))
  assert.ok(e.name && e.ingredients && e.instructions)
  assert.equal(e.glassware, undefined)
})

test('names must be unique, ignoring case', () => {
  const f = normalizeFields({ name: 'negroni', ingredients: '1 oz gin', instructions: 'Stir.' })
  assert.equal(validateFields(f, ['Negroni']).name, 'Another drink already has this name.')
  assert.deepEqual(validateFields(f, ['Boulevardier']), {})
})

test('round trip between the form and the menu format', () => {
  const c = { name: 'Negroni', ingredients: '1 oz gin, 1 oz Campari, 1 oz red vermouth', instructions: 'Stir.', glassware: 'Rocks Glass', garnish: 'Orange Peel' }
  assert.deepEqual(toCocktail(fromCocktail(c)), c)
  const bare = toCocktail(normalizeFields({ name: 'X', ingredients: '1 oz gin', instructions: 'Stir.' }))
  assert.deepEqual(Object.keys(bare), ['name', 'ingredients', 'instructions'])
})

test('changedFields names what changed in plain words', () => {
  const a = { name: 'Negroni', ingredients: '1 oz gin, 1 oz Campari', instructions: 'Stir.', garnish: 'Orange Peel' }
  const b = { ...a, ingredients: '1.25 oz gin, 1 oz Campari', garnish: 'Lemon Peel' }
  assert.deepEqual(changedFields(a, b), ['ingredients', 'garnish'])
  assert.deepEqual(changedFields(null, b), [])
  assert.deepEqual(changedFields(a, a), [])
})
