import { readFileSync, writeFileSync } from 'node:fs'

const path = 'services/api/wrangler.jsonc'
const config = JSON.parse(readFileSync(path, 'utf8'))
const deployment = process.env.DEPLOYMENT_ENV ? config.env?.[process.env.DEPLOYMENT_ENV] : config
if (!deployment) throw new Error('Unknown deployment environment')
if (!process.env.D1_DATABASE_ID) throw new Error('D1_DATABASE_ID is missing')
deployment.d1_databases[0].database_id = process.env.D1_DATABASE_ID
if (process.env.PROJECT_SLUG) {
  const environment = process.env.DEPLOYMENT_ENV
  deployment.name = `${process.env.PROJECT_SLUG}-api${environment ? `-${environment}` : ''}`
  deployment.d1_databases[0].database_name = `${process.env.PROJECT_SLUG}-${environment || 'prod'}`
}
if (process.env.B2_ENDPOINT) deployment.vars.B2_ENDPOINT = process.env.B2_ENDPOINT
if (process.env.B2_BUCKET) deployment.vars.B2_BUCKET = process.env.B2_BUCKET
if (process.env.WEB_ORIGIN) deployment.vars.WEB_ORIGIN = process.env.WEB_ORIGIN
writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`)

if (process.env.WRITE_SECRETS !== 'true') process.exit(0)
const secrets = {
  B2_KEY_ID: process.env.B2_KEY_ID,
  B2_APPLICATION_KEY: process.env.B2_APPLICATION_KEY,
}
for (const [name, value] of Object.entries(secrets)) if (!value) throw new Error(`${name} is missing`)
writeFileSync('services/api/.deployment-secrets.json', JSON.stringify(secrets))
