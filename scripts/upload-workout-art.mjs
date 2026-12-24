import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const [path, key] = process.argv.slice(2)
if (!path || !/^workouts\/icons\/[a-z0-9-]+\.png$/.test(key || '')) {
  throw new Error('Pass a PNG atlas path and a workouts/icons/<name>.png object key')
}
const bytes = readFileSync(path)
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
if (!bytes.subarray(0, 8).equals(signature) || bytes.length < 33) {
  throw new Error('Expected a PNG atlas')
}
const width = bytes.readUInt32BE(16)
const height = bytes.readUInt32BE(20)
if (width !== height || width < 256 || bytes.length > 20 * 1024 * 1024) {
  throw new Error('Atlas must be square, at least 256 pixels wide, and no larger than 20 MB')
}
for (const name of ['B2_BUCKET', 'B2_BOOTSTRAP_KEY_ID', 'B2_BOOTSTRAP_APPLICATION_KEY']) {
  if (!process.env[name]) throw new Error(`Missing ${name}`)
}
const credential = Buffer.from(
  `${process.env.B2_BOOTSTRAP_KEY_ID}:${process.env.B2_BOOTSTRAP_APPLICATION_KEY}`,
).toString('base64')
const response = await fetch('https://api.backblazeb2.com/b2api/v4/b2_authorize_account', {
  headers: { Authorization: `Basic ${credential}` },
})
if (!response.ok) throw new Error(`Storage authorization failed (${response.status})`)
const auth = await response.json()
async function api(operation, body) {
  const result = await fetch(`${auth.apiInfo.storageApi.apiUrl}/b2api/v4/${operation}`, {
    method: 'POST', headers: {
      Authorization: auth.authorizationToken, 'Content-Type': 'application/json',
    }, body: JSON.stringify(body),
  })
  if (!result.ok) throw new Error(`${operation} failed (${result.status})`)
  return result.json()
}
const { buckets } = await api('b2_list_buckets', {
  accountId: auth.accountId, bucketName: process.env.B2_BUCKET,
})
const bucket = buckets.find((item) => item.bucketName === process.env.B2_BUCKET)
if (bucket?.bucketType !== 'allPrivate') throw new Error('Expected the existing private bucket')
const sha1 = createHash('sha1').update(bytes).digest('hex')
const { files } = await api('b2_list_file_names', {
  bucketId: bucket.bucketId, prefix: key, maxFileCount: 100,
})
if (files.some((file) => file.fileName === key && file.contentSha1 === sha1)) {
  console.log(`Already uploaded ${key}`)
} else {
  const upload = await api('b2_get_upload_url', { bucketId: bucket.bucketId })
  const result = await fetch(upload.uploadUrl, {
    method: 'POST', headers: {
      Authorization: upload.authorizationToken, 'X-Bz-File-Name': encodeURIComponent(key),
      'Content-Type': 'image/png', 'X-Bz-Content-Sha1': sha1,
    }, body: bytes,
  })
  if (!result.ok) throw new Error(`Upload failed (${result.status})`)
  console.log(`Uploaded ${key} (${width}x${height})`)
}
