import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cocktails } from './cocktails.ts'
import { amountToOz, glassOf, methodOf, parseIngredient, shortAmount, specOf } from './spec.ts'

const byName = (n: string) => specOf(cocktails.find((c) => c.name === n)!)

test('parses amounts, units and names', () => {
  assert.deepEqual(parseIngredient('1.25 oz Zubrowka bison grass vodka'), { amount: '1.25 oz', name: 'Zubrowka bison grass vodka', oz: 1.25 })
  assert.deepEqual(parseIngredient('3 dashes of Angostura bitters'), { amount: '3 dashes', name: 'Angostura bitters', oz: null })
  assert.deepEqual(parseIngredient('Dash of celery bitters'), { amount: 'Dash', name: 'celery bitters', oz: null })
  assert.deepEqual(parseIngredient('Egg white'), { amount: '', name: 'Egg white', oz: null })
  assert.equal(parseIngredient('3/4 oz lemon juice').oz, 0.75)
  assert.equal(parseIngredient('0.75 - 1 oz lime juice').oz, 0.75)
  assert.equal(parseIngredient('1 shot espresso').oz, 1)
})

test('amountToOz handles ml and ignores dashes', () => {
  assert.equal(amountToOz('30 ml'), 1)
  assert.equal(amountToOz('3 dashes'), null)
})

test('shorthand amounts read like a bartender says them', () => {
  assert.equal(shortAmount('0.75 oz'), '¾')
  assert.equal(shortAmount('1.25 oz'), '1¼')
  assert.equal(shortAmount('3/4 oz'), '¾')
  assert.equal(shortAmount('2 oz'), '2')
  assert.equal(shortAmount('3 dashes'), '3 ds')
})

test('glass shapes come from the glassware text', () => {
  assert.equal(glassOf('Coupe or Nick & Nora Glass'), 'coupe')
  assert.equal(glassOf('16 oz Pint Glass'), 'highball')
  assert.equal(glassOf('Absinthe-Washed Rocks Glass'), 'rocks')
  assert.equal(glassOf('Large Wine Glass'), 'wine')
  assert.equal(glassOf(undefined), 'rocks')
})

test('Negroni: equal bands, red tint, stirred in a rocks glass', () => {
  const s = byName('Negroni')
  assert.deepEqual(s.bands.map((b) => b.oz), [1, 1, 1])
  assert.equal(s.tint, '#c4201a')
  assert.equal(s.method, 'Stir')
  assert.equal(s.glass, 'rocks')
  assert.equal(s.garnish, 'Orange Peel')
  assert.equal(s.shorthand, '1 gin · 1 Campari · 1 red vermouth · 3 ds Angostura bitters')
})

test('every drink gets a spec with at least one ingredient and a step', () => {
  for (const c of cocktails) {
    const s = specOf(c)
    assert.ok(s.ingredients.length > 0, c.name)
    assert.ok(s.steps.length > 0, c.name)
    assert.match(s.tint, /^#[0-9a-f]{6}$/, c.name)
  }
})

test('"None" garnish is left empty', () => {
  assert.equal(byName('White Linen').garnish, '')
})

test('full-recipe amounts use fractions and keep the unit', async () => {
  const { displayAmount } = await import('./spec.ts')
  assert.equal(displayAmount('0.75 oz'), '¾ oz')
  assert.equal(displayAmount('1.5 oz'), '1½ oz')
  assert.equal(displayAmount('3/4 oz'), '¾ oz')
  assert.equal(displayAmount('3 dashes'), '3 dashes')
})

test('editor-typed amounts: leading-dot decimals and "Top"', () => {
  assert.deepEqual(parseIngredient('.75 oz Lime Juice'), { amount: '.75 oz', name: 'Lime Juice', oz: 0.75 })
  assert.equal(parseIngredient('Top Grapefruit Soda').amount, 'Top')
  assert.equal(parseIngredient('Topo Chico').amount, '')
  assert.equal(methodOf('Build over ice. Top with soda. Stir gently.'), 'Build')
  assert.equal(methodOf('Stir. Serve over a big cube.'), 'Stir')
})
