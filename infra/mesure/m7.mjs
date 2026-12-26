import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

function origin(value) {
  const url = new URL(value)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.href !== url.origin + '/') throw Error('Origine incorrecte')
  return url.origin
}

export function evaluate(report, expected) {
  const target = origin(expected)
  if (typeof report?.['@version'] !== 'string' || !report['@version'].trim() ||
      !Array.isArray(report.site)) throw Error('Format incorrect')
  const sites = report.site.filter(site => origin(site['@name']) === target)
  if (sites.length !== 1 || !Array.isArray(sites[0].alerts)) throw Error('Site absent ou ambigu')
  const counts = [0, 0, 0, 0]
  for (const alert of sites[0].alerts) {
    const code = alert.riskcode
    if (!['string', 'number'].includes(typeof code) || !/^[0-3]$/.test(String(code)))
      throw Error('Niveau inconnu')
    counts[Number(code)]++
  }
  const [, , medium, high] = counts
  return { high, medium, seuilCD: high === 0, cibleV1: high + medium === 0 }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 4) throw Error()
    const result = evaluate(JSON.parse(readFileSync(process.argv[2], 'utf8')), process.argv[3])
    console.log(JSON.stringify(result))
    process.exitCode = result.seuilCD ? 0 : 1
  } catch {
    console.error('M7 non mesurée. Vérifier le rapport JSON traditionnel et l’origine attendue.')
    process.exitCode = 2
  }
}
