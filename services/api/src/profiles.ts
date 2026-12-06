type Settings = {
  name: string; avatar: string; pin_hash: string | null; pin_salt: string | null;
  failed_attempts: number; locked_until: number;
  goal: string | null;
  goals: string;
  weight_lb: number | null; height_inches: number | null; age: number | null;
  measurement_unit: 'imperial' | 'metric';
}
type Measurements = {
  weightLb?: unknown; heightInches?: unknown; age?: unknown; measurementUnit?: unknown;
}

function readMeasurements(body: Measurements, previous?: Settings | null) {
  const values = {
    weightLb: body.weightLb === undefined ? previous?.weight_lb ?? null : body.weightLb,
    heightInches: body.heightInches === undefined ? previous?.height_inches ?? null : body.heightInches,
    age: body.age === undefined ? previous?.age ?? null : body.age,
    measurementUnit: body.measurementUnit ?? previous?.measurement_unit ?? 'imperial',
  }
  function valid(value: unknown, maximum: number, integer = false) {
    return value === null || typeof value === 'number' && Number.isFinite(value) &&
      value >= 1 && value <= maximum && (!integer || Number.isInteger(value))
  }
  if (!valid(values.weightLb, 2000) || !valid(values.heightInches, 120) ||
    !valid(values.age, 130, true) || !['imperial', 'metric'].includes(values.measurementUnit as string)) {
    return { error: 'Enter valid weight, height, age, and units.', values }
  }
  return { error: null, values }
}
const json = (body: unknown, status = 200) => Response.json(body, { status })
const avatars = ['man', 'woman', 'boy', 'girl']
const goals = ['build-muscle', 'lose-weight', 'improve-fitness', 'get-healthier']
const publicProfile = (id: string, row: Settings, owner: boolean) => ({
  id, name: row.name, avatar: row.avatar, hasPin: Boolean(row.pin_hash),
  role: owner ? 'Owner' : 'Member', goal: row.goal, goals: JSON.parse(row.goals),
  weightLb: row.weight_lb, heightInches: row.height_inches, age: row.age,
  measurementUnit: row.measurement_unit,
})

async function hashPin(pin: string, salt: string) {
  const encoder = new TextEncoder()
  const material = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false,
    ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 100000, salt: encoder.encode(salt),
  }, material, 256)
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function profileRequest(request: Request, db: D1Database, userId: string) {
  const path = new URL(request.url).pathname
  const ownerId = `owner:${userId}`
  if (path === '/api/profiles' && request.method === 'GET') {
    const results = await db.batch([
      db.prepare(`SELECT p.id, p.name, COALESCE(s.avatar, 'man') AS avatar,
        (s.pin_hash IS NOT NULL) AS hasPin, s.goal, COALESCE(s.goals, '[]') AS goals,
        s.weight_lb AS weightLb,
        s.height_inches AS heightInches, s.age,
        COALESCE(s.measurement_unit, 'imperial') AS measurementUnit, 'Member' AS role FROM profiles p
        LEFT JOIN profile_settings s ON s.profile_id = p.id AND s.user_id = p.user_id
        WHERE p.user_id = ? ORDER BY p.created_at`).bind(userId),
      db.prepare('SELECT * FROM profile_settings WHERE user_id = ? AND profile_id = ?')
        .bind(userId, ownerId),
    ])
    const owner = results[1].results[0] as Settings | undefined
    const rows = results[0].results as Array<Record<string, unknown> & { goals: string }>
    const members = rows.map((row) => ({
      ...row, goals: JSON.parse(row.goals as string),
    }))
    return json([...(owner ? [publicProfile(ownerId, owner, true)] : []), ...members])
  }
  if (path === '/api/profiles' && request.method === 'POST') {
    const body = await request.json() as Measurements & {
      name?: unknown; avatar?: unknown; pin?: unknown; goal?: unknown; goals?: unknown;
    }
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name || name.length > 40) return json({ error: 'Invalid name' }, 400)
    const avatar = body.avatar ?? 'man'
    if (!avatars.includes(avatar as string)) return json({ error: 'Choose a profile image.' }, 400)
    const goal = body.goal ?? null
    if (goal !== null && !goals.includes(goal as string)) {
      return json({ error: 'Choose a valid goal.' }, 400)
    }
    const selectedGoals = body.goals ?? (goal ? [goal] : [])
    if (!Array.isArray(selectedGoals) || selectedGoals.length > goals.length ||
      selectedGoals.some((value) => typeof value !== 'string' || !goals.includes(value))) {
      return json({ error: 'Choose valid goals.' }, 400)
    }
    const uniqueGoals = [...new Set(selectedGoals)]
    const pin = body.pin === '' ? null : body.pin
    if (pin !== undefined && pin !== null &&
      (typeof pin !== 'string' || !/^[0-9]{4}$/.test(pin))) {
      return json({ error: 'Use a PIN of exactly 4 digits, or leave it empty.' }, 400)
    }
    const id = crypto.randomUUID()
    const measurements = readMeasurements(body)
    if (measurements.error) return json({ error: measurements.error }, 400)
    const { weightLb, heightInches, age, measurementUnit } = measurements.values
    const salt = typeof pin === 'string' ? crypto.randomUUID() : null
    const hash = typeof pin === 'string' ? await hashPin(pin, salt!) : null
    await db.batch([
      db.prepare('INSERT INTO profiles(id,user_id,name) VALUES(?,?,?)').bind(id, userId, name),
      db.prepare(`INSERT INTO profile_settings
        (user_id,profile_id,name,avatar,pin_hash,pin_salt,goal,
        weight_lb,height_inches,age,measurement_unit,goals) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(userId, id, name, avatar, hash, salt, goal, weightLb, heightInches, age,
          measurementUnit, JSON.stringify(uniqueGoals)),
    ])
    return json({ id, name, avatar, goal, goals: uniqueGoals, ...measurements.values,
      hasPin: Boolean(hash), role: 'Member' }, 201)
  }
  const match = path.match(/^\/api\/profiles\/([^/]+)(\/unlock)?$/)
  if (!match) return null
  const id = decodeURIComponent(match[1])
  const owner = id === ownerId
  if (!owner) {
    const record = await db.prepare('SELECT id FROM profiles WHERE id = ? AND user_id = ?')
      .bind(id, userId).first()
    if (!record) return json({ error: 'Profile not found' }, 404)
  }
  const settings = await db.prepare(
    'SELECT * FROM profile_settings WHERE user_id = ? AND profile_id = ?',
  ).bind(userId, id).first<Settings>()

  if (match[2] && request.method === 'POST') {
    if (!settings?.pin_hash) return json({ ok: true })
    if (settings.locked_until > Math.floor(Date.now() / 1000)) {
      return json({ error: 'Too many attempts. Wait one minute and try again.' }, 429)
    }
    const body = await request.json() as { pin?: unknown }
    if (typeof body.pin !== 'string' || !/^[0-9]{4}$/.test(body.pin)) {
      return json({ error: 'Enter a PIN of exactly 4 digits.' }, 400)
    }
    const actual = await hashPin(body.pin, settings.pin_salt!)
    let difference = actual.length ^ settings.pin_hash.length
    for (let index = 0; index < actual.length; index++) {
      difference |= actual.charCodeAt(index) ^ settings.pin_hash.charCodeAt(index)
    }
    if (difference) {
      await db.prepare(`UPDATE profile_settings SET
        failed_attempts = CASE WHEN locked_until > 0 AND locked_until <= unixepoch()
          THEN 1 ELSE failed_attempts + 1 END,
        locked_until = CASE WHEN failed_attempts >= 4 AND locked_until = 0
          THEN unixepoch() + 60 WHEN locked_until <= unixepoch() THEN 0 ELSE locked_until END
        WHERE user_id = ? AND profile_id = ?`).bind(userId, id).run()
      return json({ error: 'Incorrect PIN. Try again.' }, 403)
    }
    await db.prepare(`UPDATE profile_settings SET failed_attempts = 0, locked_until = 0
      WHERE user_id = ? AND profile_id = ?`).bind(userId, id).run()
    return json({ ok: true })
  }
  if (match[2]) return null
  if (request.method === 'PUT') {
    const body = await request.json() as Measurements & { name?: unknown; avatar?: unknown; pin?: unknown }
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name || name.length > 40 || !avatars.includes(body.avatar as string)) {
      return json({ error: 'Enter a name up to 40 characters and choose a profile image.' }, 400)
    }
    if (body.pin !== undefined && body.pin !== null &&
      (typeof body.pin !== 'string' || !/^[0-9]{4}$/.test(body.pin))) {
      return json({ error: 'Use a PIN of exactly 4 digits.' }, 400)
    }
    let hash = settings?.pin_hash || null
    const measurements = readMeasurements(body, settings)
    if (measurements.error) return json({ error: measurements.error }, 400)
    const { weightLb, heightInches, age, measurementUnit } = measurements.values
    let salt = settings?.pin_salt || null
    if (body.pin === null) { hash = null; salt = null }
    else if (typeof body.pin === 'string') {
      salt = crypto.randomUUID()
      hash = await hashPin(body.pin, salt)
    }
    const commands = [db.prepare(`INSERT INTO profile_settings
      (user_id, profile_id, name, avatar, pin_hash, pin_salt,
      weight_lb,height_inches,age,measurement_unit) VALUES(?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(user_id, profile_id) DO UPDATE SET name=excluded.name, avatar=excluded.avatar,
      pin_hash=excluded.pin_hash, pin_salt=excluded.pin_salt, failed_attempts=0, locked_until=0,
      weight_lb=excluded.weight_lb, height_inches=excluded.height_inches,
      age=excluded.age, measurement_unit=excluded.measurement_unit`)
      .bind(userId, id, name, body.avatar, hash, salt, weightLb, heightInches, age, measurementUnit)]
    if (!owner) commands.push(db.prepare('UPDATE profiles SET name = ? WHERE id = ? AND user_id = ?')
      .bind(name, id, userId))
    await db.batch(commands)
    return json({ id, name, avatar: body.avatar, goal: settings?.goal ?? null,
      goals: JSON.parse(settings?.goals ?? '[]'), ...measurements.values,
      hasPin: Boolean(hash), role: owner ? 'Owner' : 'Member' })
  }
  if (request.method === 'DELETE') {
    if (owner) return json({ error: 'The owner profile cannot be deleted.' }, 403)
    const owned = 'SELECT id FROM profiles WHERE id = ? AND user_id = ?'
    const results = await db.batch([
      db.prepare('DELETE FROM workout_runs WHERE user_id = ? AND profile_id = ?').bind(userId, id),
      db.prepare(`DELETE FROM plan_exercises WHERE plan_id IN
        (SELECT id FROM workout_plans WHERE user_id = ? AND profile_id = ?)`).bind(userId, id),
      db.prepare('DELETE FROM workout_plans WHERE user_id = ? AND profile_id = ?').bind(userId, id),
      db.prepare('DELETE FROM exercise_favorites WHERE user_id = ? AND profile_id = ?')
        .bind(userId, id),
      db.prepare(`DELETE FROM progress WHERE profile_id IN (${owned})`).bind(id, userId),
      db.prepare(`DELETE FROM favorites WHERE profile_id IN (${owned})`).bind(id, userId),
      db.prepare('DELETE FROM profile_settings WHERE profile_id = ? AND user_id = ?').bind(id, userId),
      db.prepare('DELETE FROM profiles WHERE id = ? AND user_id = ?').bind(id, userId),
    ])
    return results[results.length - 1].meta.changes
      ? json({ ok: true }) : json({ error: 'Profile not found' }, 404)
  }
  return null
}
