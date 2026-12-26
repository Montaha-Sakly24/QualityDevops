import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (cmd, args, cwd = root, env = process.env) =>
  execFileSync(cmd, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const check = process.argv[2] === '--check'
if (process.argv.length !== (check ? 3 : 2)) throw Error('Usage: node scripts/staging-local.mjs [--check]')
const sha = read('git', ['rev-parse', 'HEAD'])
const project = 'qd-' + randomBytes(8).toString('hex')
const dir = mkdtempSync(join(tmpdir(), 'qd-'))
const env = {
  ...process.env, COMPOSE_DISABLE_ENV_FILE: '1', COMPOSE_PROFILES: '',
  MONGO_USER: 'pfe', MONGO_PASSWORD: randomBytes(32).toString('hex'),
  JWT_SECRET: randomBytes(32).toString('hex'), REGISTRY: '', VERSION: 'local-' + sha,
  HTTP_PORT: '127.0.0.1:0'
}
delete env.COMPOSE_ENV_FILES
const args = ['compose', '-p', project, '-f', 'compose.yaml']
const compose = (...params) => execFileSync('docker', [...args, ...params], { cwd: dir, env, stdio: 'inherit' })

async function verify(path) {
  const response = await fetch('http://' + address + path, { redirect: 'error', signal: AbortSignal.timeout(10000) })
  assert.equal(response.status, 200, path)
  for (const [name, value] of Object.entries({
    'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin'
  })) assert.equal(response.headers.get(name), value, path + ' ' + name)
  const policy = response.headers.get('content-security-policy') ?? ''
  const directives = policy.split(';').map(s => s.trim())
  for (const rule of ["default-src 'self'", "script-src 'self'", "object-src 'none'",
    "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"])
    assert.ok(directives.includes(rule), path + ' ' + rule)
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|\*/i)
  const styles = directives.find(rule => rule.startsWith('style-src ')) ?? ''
  assert.match(styles, /^style-src 'self'(?: 'sha256-[\w+/]+=*'| 'nonce-[a-f0-9]{32}')+$/)
  if (path === '/health') {
    const data = await response.json()
    assert.equal(data.status, 'ok')
    assert.equal(data.database, 'connected')
  } else {
    const html = await response.text()
    assert.match(html, /id="root"/)
    const nonce = html.match(/<meta name="csp-nonce" nonce="([a-f0-9]{32})">/)?.[1]
    assert.ok(nonce && styles.includes("'nonce-" + nonce + "'"), 'Nonce CSP du document')
  }
  return response.status
}

let address
try {
  // Seuls les fichiers du commit entrent dans les contextes de construction.
  console.log('Commit', sha, 'Projet', project)
  read('git', ['archive', '--format=tar', '-o', join(dir, 'source.tar'), sha,
    'compose.yaml', 'backend-main', 'frontend-main'])
  read('tar', ['-xf', 'source.tar'], dir)
  const version = read('docker', ['compose', 'version', '--short'])
  const config = JSON.parse(read('docker', [...args, 'config', '--format', 'json'], dir, env))
  assert.equal(config.name, project)
  const ports = Object.values(config.services).flatMap(s => s.ports ?? [])
  assert.equal(ports.length, 1)
  assert.equal(ports[0].host_ip, '127.0.0.1')
  assert.equal(ports[0].target, 8080)
  console.log('Configuration Compose validée', version)
  if (!check) {
    const endpoint = (!env.DOCKER_CONTEXT && env.DOCKER_HOST) ||
      read('docker', ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'])
    assert.match(endpoint, /^(unix:\/\/\/|npipe:\/{2,4}\.\/pipe\/)/, 'Docker local requis')
    read('docker', ['info', '--format', '{{.ServerVersion}}'])
    let result
    try {
      compose('up', '--build', '-d', '--wait', '--wait-timeout', '180')
      address = read('docker', [...args, 'port', 'frontend', '8080'], dir, env)
      assert.match(address, /^127\.0\.0\.1:\d+$/)
      result = { sha, date: new Date().toISOString(), compose: version,
        health: await verify('/health'), database: 'connected', login: await verify('/login'),
        headers: 'ok', M7: 'non mesurée' }
    } finally {
      compose('down', '--volumes')
    }
    const out = join(root, 'docs', 'mesures', 'local-staging-' + project)
    mkdirSync(out, { recursive: true })
    writeFileSync(join(out, 'verification.json'), JSON.stringify(result, null, 2) + '\n')
    console.log(result, out)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
