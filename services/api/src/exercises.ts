type Exercise = {
  id: string; name: string; muscle_group: string; equipment: string; difficulty: string;
  primary_muscles: string; secondary_muscles: string; instructions: string; form_tips: string;
  media_prefix: string; favorite: number;
  sprite_config: string | null;
}
const json = (body: unknown, status = 200) => Response.json(body, { status })
const avatars = ['man', 'woman', 'boy', 'girl']

export async function exerciseRequest(
  request: Request, db: D1Database, userId: string, signImage: (key: string) => Promise<string>,
) {
  const url = new URL(request.url)
  const path = url.pathname
  if (!/^\/api\/(exercises|plans)(\/|$)/.test(path)) return null
  const mutating = request.method !== 'GET'
  if (!['GET', 'POST', 'PUT'].includes(request.method)) {
    return json({ error: 'Method not allowed' }, 405)
  }
  let body: Record<string, unknown> = {}
  if (mutating) {
    try {
      const parsed = await request.json()
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return json({ error: 'Invalid request' }, 400)
      }
      body = parsed as Record<string, unknown>
    } catch { return json({ error: 'Invalid JSON' }, 400) }
  }
  const profileId = mutating ? body.profileId : url.searchParams.get('profileId')
  if (typeof profileId !== 'string' || !profileId) {
    return json({ error: 'Choose a profile.' }, 400)
  }
  if (profileId !== `owner:${userId}`) {
    const owned = await db.prepare('SELECT id FROM profiles WHERE id = ? AND user_id = ?')
      .bind(profileId, userId).first()
    if (!owned) return json({ error: 'Profile not found' }, 404)
  }
  if (path === '/api/exercises' && request.method === 'GET') {
    const avatar = url.searchParams.get('avatar') || 'man'
    if (!avatars.includes(avatar)) return json({ error: 'Invalid profile image' }, 400)
    const query = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 100)
    const { results } = await db.prepare(`SELECT e.*, EXISTS(
      SELECT 1 FROM exercise_favorites f WHERE f.exercise_id = e.id
      AND f.user_id = ? AND f.profile_id = ?) AS favorite FROM exercises e ORDER BY e.name`)
      .bind(userId, profileId).all<Exercise>()
    const rows = results.filter((row) => {
      const search = `${row.name} ${row.muscle_group} ${row.primary_muscles} ${row.secondary_muscles}`
      return (!query || search.toLowerCase().includes(query)) &&
        (!url.searchParams.get('muscle') || row.muscle_group === url.searchParams.get('muscle')) &&
        (!url.searchParams.get('equipment') || row.equipment === url.searchParams.get('equipment')) &&
        (!url.searchParams.get('difficulty') || row.difficulty === url.searchParams.get('difficulty'))
    })
    return json(await Promise.all(rows.map(async (row) => {
      const sprite = row.sprite_config ? JSON.parse(row.sprite_config) : null
      const format = sprite?.format === 'webp' ? 'webp' : 'png'
      return {
        id: row.id, name: row.name, muscleGroup: row.muscle_group, equipment: row.equipment,
        difficulty: row.difficulty, favorite: Boolean(row.favorite),
        primaryMuscles: JSON.parse(row.primary_muscles),
        secondaryMuscles: JSON.parse(row.secondary_muscles),
        instructions: JSON.parse(row.instructions), formTips: JSON.parse(row.form_tips),
        images: sprite ? [] : await Promise.all([1, 2, 3].map((frame) =>
          signImage(`${row.media_prefix}/${avatar}-${row.id}-${frame}.png`))),
        sprite: sprite ? { ...sprite,
          src: await signImage(`${row.media_prefix}/${avatar}-${row.id}.${format}`),
        } : null,
      }
    })))
  }
  const favorite = path.match(/^\/api\/exercises\/([^/]+)\/favorite$/)
  if (favorite && request.method === 'PUT') {
    const exerciseId = decodeURIComponent(favorite[1])
    if (typeof body.favorite !== 'boolean') return json({ error: 'Invalid favorite value' }, 400)
    if (!await db.prepare('SELECT id FROM exercises WHERE id = ?').bind(exerciseId).first()) {
      return json({ error: 'Exercise not found' }, 404)
    }
    await db.prepare(body.favorite
      ? `INSERT INTO exercise_favorites(user_id,profile_id,exercise_id) VALUES(?,?,?)
          ON CONFLICT DO NOTHING`
      : 'DELETE FROM exercise_favorites WHERE user_id = ? AND profile_id = ? AND exercise_id = ?')
      .bind(userId, profileId, exerciseId).run()
    return json({ favorite: body.favorite })
  }
  if (path === '/api/plans' && request.method === 'GET') {
    const { results: plans } = await db.prepare(`SELECT id, name, created_at AS createdAt
      FROM workout_plans WHERE user_id = ? AND profile_id = ? ORDER BY created_at DESC, id`)
      .bind(userId, profileId).all<{ id: string; name: string; createdAt: string }>()
    const { results: exercises } = await db.prepare(`SELECT pe.plan_id AS planId, e.id, e.name
      FROM plan_exercises pe JOIN exercises e ON e.id = pe.exercise_id
      JOIN workout_plans p ON p.id = pe.plan_id WHERE p.user_id = ? AND p.profile_id = ?
      ORDER BY pe.position, e.name`).bind(userId, profileId)
      .all<{ planId: string; id: string; name: string }>()
    return json(plans.map((plan) => ({ ...plan,
      exercises: exercises.filter((item) => item.planId === plan.id)
        .map((item) => ({ id: item.id, name: item.name })),
    })))
  }
  const addToPlan = path.match(/^\/api\/plans\/([^/]+)\/exercises$/)
  if (request.method === 'POST' && (path === '/api/plans' || addToPlan)) {
    const exerciseId = body.exerciseId
    if (typeof exerciseId !== 'string' ||
      !await db.prepare('SELECT id FROM exercises WHERE id = ?').bind(exerciseId).first()) {
      return json({ error: 'Choose a valid exercise.' }, 400)
    }
    if (addToPlan) {
      const id = decodeURIComponent(addToPlan[1])
      const plan = await db.prepare(`SELECT id FROM workout_plans
        WHERE id = ? AND user_id = ? AND profile_id = ?`).bind(id, userId, profileId).first()
      if (!plan) return json({ error: 'Plan not found' }, 404)
      await db.prepare(`INSERT INTO plan_exercises(plan_id,exercise_id,position)
        SELECT ?, ?, COALESCE(MAX(position), -1) + 1 FROM plan_exercises WHERE plan_id = ?
        ON CONFLICT DO NOTHING`).bind(id, exerciseId, id).run()
      return json({ ok: true })
    }
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name || name.length > 60) return json({ error: 'Enter a plan name up to 60 characters.' }, 400)
    const id = crypto.randomUUID()
    await db.batch([
      db.prepare('INSERT INTO workout_plans(id,user_id,profile_id,name) VALUES(?,?,?,?)')
        .bind(id, userId, profileId, name),
      db.prepare('INSERT INTO plan_exercises(plan_id,exercise_id,position) VALUES(?,?,0)')
        .bind(id, exerciseId),
    ])
    return json({ id, name, exercises: [{ id: exerciseId }] }, 201)
  }
  return json({ error: 'Not found' }, 404)
}
