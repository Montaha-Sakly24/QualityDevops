import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate } from './m7.mjs'

const target = 'https://staging.example'
const report = (...levels) => ({
  '@version': 'test',
  site: [{ '@name': target, alerts: levels.map(riskcode => ({ riskcode, instances: [{}, {}] })) }]
})

test('zéro alerte sur le site attendu', () => {
  assert.deepEqual(evaluate(report(), target + '/'), { high: 0, medium: 0, seuilCD: true, cibleV1: true })
})
test('Medium empêche la cible finale uniquement', () => {
  assert.deepEqual(evaluate(report(0, '1', '2'), target), { high: 0, medium: 1, seuilCD: true, cibleV1: false })
})
test('High bloque, comptage par alerte et par origine', () => {
  const data = report(3, '3', 2)
  data.site.push({ '@name': target + ':8443', alerts: [{ riskcode: '3' }] })
  assert.deepEqual(evaluate(data, target), { high: 2, medium: 1, seuilCD: false, cibleV1: false })
})
test('aucun résultat si le rapport est incomplet ou ambigu', () => {
  const data = report()
  for (const invalid of [{}, { ...data, site: [] }, { ...data, site: [...data.site, ...data.site] },
    { ...data, site: [{ '@name': target }] }, report(null), report(4), report(''), report([3])])
    assert.throws(() => evaluate(invalid, target))
  assert.throws(() => evaluate(data, target + ':8081'))
})
