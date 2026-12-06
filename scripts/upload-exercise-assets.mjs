import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

const directory = process.argv[2]
const exerciseId = process.argv[3]
const bucketName = process.env.B2_BUCKET
const sprite = process.argv.includes('--sprite')
const frameCountIndex = process.argv.indexOf('--frames')
const spriteFrames = frameCountIndex < 0 ? 4 : Number(process.argv[frameCountIndex + 1])
if (sprite && (!Number.isInteger(spriteFrames) || spriteFrames < 1)) {
  throw new Error('--frames must be a positive integer')
}
if (!directory || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(exerciseId || '') || !bucketName) {
  throw new Error('Pass an asset directory and exercise ID, and set B2_BUCKET')
}
const basic = Buffer.from(
  `${process.env.B2_BOOTSTRAP_KEY_ID}:${process.env.B2_BOOTSTRAP_APPLICATION_KEY}`,
).toString('base64')
const authResponse = await fetch('https://api.backblazeb2.com/b2api/v4/b2_authorize_account', {
  headers: { Authorization: `Basic ${basic}` },
})
if (!authResponse.ok) throw new Error(`Storage authorization failed (${authResponse.status})`)
const auth = await authResponse.json()
const storage = auth.apiInfo.storageApi
async function api(operation, body) {
  const response = await fetch(`${storage.apiUrl}/b2api/v4/${operation}`, {
    method: 'POST', headers: { Authorization: auth.authorizationToken,
      'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${operation} failed (${response.status})`)
  return response.json()
}
const files = readdirSync(directory)
const assets = []
for (const avatar of ['man', 'woman', 'boy', 'girl']) {
  for (const frame of sprite ? [null] : [1, 2, 3]) {
    const name = `${avatar}-${exerciseId}${frame ? `-${frame}` : ''}.png`
    if (!files.includes(name)) throw new Error(`Missing ${name}`)
    const bytes = readFileSync(join(directory, name))
    if (!bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
      throw new Error(`Invalid PNG: ${name}`)
    }
    if (sprite && bytes.readUInt32BE(16) < spriteFrames) {
      throw new Error(`Sprite sheet is too narrow for ${spriteFrames} frames: ${name}`)
    }
    assets.push({ name, bytes, sha1: createHash('sha1').update(bytes).digest('hex') })
  }
}
const listed = await api('b2_list_buckets', { accountId: auth.accountId, bucketName })
const bucket = listed.buckets.find(item => item.bucketName === bucketName)
if (!bucket || bucket.bucketType !== 'allPrivate') throw new Error('Private exercise bucket missing')
const prefix = `workouts/${exerciseId}/`
const existing = await api('b2_list_file_names', { bucketId: bucket.bucketId, prefix, maxFileCount: 1000 })
for (const asset of assets) {
  const fileName = prefix + asset.name
  if (existing.files.some(file => file.fileName === fileName && file.contentSha1 === asset.sha1)) {
    console.log(`Already uploaded ${asset.name}`)
    continue
  }
  let uploaded = false
  for (let attempt = 0; attempt < 3; attempt++) {
    const upload = await api('b2_get_upload_url', { bucketId: bucket.bucketId })
    const response = await fetch(upload.uploadUrl, {
      method: 'POST', headers: {
        Authorization: upload.authorizationToken,
        'X-Bz-File-Name': encodeURIComponent(fileName),
        'Content-Type': 'image/png', 'X-Bz-Content-Sha1': asset.sha1,
      }, body: asset.bytes,
    })
    if (response.ok) { uploaded = true; break }
    await response.body?.cancel()
    if (response.status < 500 && response.status !== 429 && response.status !== 401) {
      throw new Error(`Upload failed for ${asset.name} (${response.status})`)
    }
    await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt))
  }
  if (!uploaded) throw new Error(`Upload failed after retries: ${asset.name}`)
  console.log(`Uploaded ${asset.name}`)
}
