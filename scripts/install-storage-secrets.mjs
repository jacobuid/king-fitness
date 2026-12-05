import { spawnSync } from 'node:child_process'

const secrets = {
  B2_KEY_ID: process.env.B2_KEY_ID,
  B2_APPLICATION_KEY: process.env.B2_APPLICATION_KEY,
}
for (const [name, value] of Object.entries(secrets)) {
  if (!value) throw new Error(`${name} is missing`)
}
const args = ['wrangler', 'secret', 'bulk', '--config', 'services/api/wrangler.jsonc']
if (process.env.DEPLOYMENT_ENV) args.push('--env', process.env.DEPLOYMENT_ENV)
const result = spawnSync('npx', args, {
  input: JSON.stringify(secrets), encoding: 'utf8',
  env: process.env, shell: process.platform === 'win32',
})
if (result.status !== 0) throw new Error('Could not install Worker storage secrets')
console.log('Installed scoped storage credentials in Worker secrets')
