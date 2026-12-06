type RunExercise = {
  id: string; name: string; sets: number | null; reps: number | null;
  workSeconds: number | null; restSeconds: number;
}
type Run = {
  id: string; workoutId: string; name: string; description: string; exercises: string;
  status: string; startedAt: number; completedAt: number | null; durationSeconds: number | null;
  exercisesCompleted: number | null; setsCompleted: number | null; repsCompleted: number | null;
}
const columns = `id, workout_id AS workoutId, workout_name AS name, description, exercises,
  status, started_at AS startedAt, completed_at AS completedAt, duration_seconds AS durationSeconds,
  exercises_completed AS exercisesCompleted, sets_completed AS setsCompleted, reps_completed AS repsCompleted`
const json = (value: unknown, status = 200) => Response.json(value, { status })
const publicRun = (run: Run) => ({ ...run, exercises: JSON.parse(run.exercises) as RunExercise[] })

export async function workoutRunRequest(request: Request, db: D1Database, userId: string) {
  const url = new URL(request.url)
  if (!/^\/api\/workout-(runs|results)(\/|$)/.test(url.pathname)) return null
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'Method not allowed' }, 405)
  let body: Record<string, unknown> = {}
  if (request.method === 'POST') {
    try {
      const parsed = await request.json()
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid body')
      body = parsed as Record<string, unknown>
    } catch { return json({ error: 'Invalid JSON' }, 400) }
  }
  const profileId = request.method === 'GET' ? url.searchParams.get('profileId') : body.profileId
  if (typeof profileId !== 'string' || !profileId) return json({ error: 'Choose a profile.' }, 400)
  if (profileId !== `owner:${userId}` && !await db.prepare(
    'SELECT id FROM profiles WHERE id = ? AND user_id = ?',
  ).bind(profileId, userId).first()) return json({ error: 'Profile not found' }, 404)

  if (url.pathname === '/api/workout-results' && request.method === 'GET') {
    const history = await db.prepare(`SELECT ${columns} FROM workout_runs
      WHERE user_id = ? AND profile_id = ? AND status = 'completed'
      ORDER BY completed_at DESC, id DESC LIMIT 100`).bind(userId, profileId).all<Run>()
    const totals = await db.prepare(`SELECT COUNT(*) AS workouts,
      COALESCE(SUM(duration_seconds),0) AS durationSeconds,
      COALESCE(SUM(exercises_completed),0) AS exercises,
      COALESCE(SUM(sets_completed),0) AS sets, COALESCE(SUM(reps_completed),0) AS reps
      FROM workout_runs WHERE user_id = ? AND profile_id = ? AND status = 'completed'`)
      .bind(userId, profileId).first()
    return json({ totals, workouts: history.results.map(publicRun) })
  }

  if (url.pathname === '/api/workout-runs' && request.method === 'POST') {
    if (typeof body.workoutId !== 'string') return json({ error: 'Choose a workout.' }, 400)
    const workout = await db.prepare(`SELECT id, name, description FROM workout_plans
      WHERE id = ? AND user_id = ? AND profile_id = ?`).bind(body.workoutId, userId, profileId)
      .first<{ id: string; name: string; description: string }>()
    if (!workout) return json({ error: 'Workout not found' }, 404)
    const { results: exercises } = await db.prepare(`SELECT e.id, e.name, pe.sets, pe.reps,
      pe.work_seconds AS workSeconds, pe.rest_seconds AS restSeconds
      FROM plan_exercises pe JOIN exercises e ON e.id = pe.exercise_id
      WHERE pe.plan_id = ? ORDER BY pe.position, e.name`).bind(workout.id).all<RunExercise>()
    if (!exercises.length) return json({ error: 'Add at least one exercise before starting this workout.' }, 400)
    const id = crypto.randomUUID()
    const startedAt = Date.now()
    await db.prepare(`INSERT INTO workout_runs
      (id,user_id,profile_id,workout_id,workout_name,description,exercises,started_at)
      VALUES(?,?,?,?,?,?,?,?)`).bind(id, userId, profileId, workout.id, workout.name,
      workout.description, JSON.stringify(exercises), startedAt).run()
    return json({ id, workoutId: workout.id, name: workout.name,
      description: workout.description, exercises, status: 'active', startedAt }, 201)
  }

  const match = url.pathname.match(/^\/api\/workout-runs\/([^/]+)(\/(complete|abandon))?$/)
  if (!match) return json({ error: 'Not found' }, 404)
  const run = await db.prepare(`SELECT ${columns} FROM workout_runs
    WHERE id = ? AND user_id = ? AND profile_id = ?`).bind(match[1], userId, profileId).first<Run>()
  if (!run) return json({ error: 'Workout session not found' }, 404)
  if (!match[2] && request.method === 'GET') return json(publicRun(run))
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (match[3] === 'abandon') {
    if (run.status === 'completed') return json({ error: 'This workout is already completed.' }, 409)
    await db.prepare(`UPDATE workout_runs SET status = 'abandoned'
      WHERE id = ? AND user_id = ? AND profile_id = ? AND status = 'active'`)
      .bind(run.id, userId, profileId).run()
    return json({ ok: true })
  }
  if (match[3] !== 'complete') return json({ error: 'Not found' }, 404)
  if (run.status === 'completed') return json(publicRun(run))
  if (run.status !== 'active') return json({ error: 'This workout is no longer active.' }, 409)
  const exercises = JSON.parse(run.exercises) as RunExercise[]
  const sets = exercises.reduce((sum, exercise) => sum + (exercise.sets ?? 1), 0)
  const reps = exercises.reduce((sum, exercise) => sum + (exercise.sets ?? 1) * (exercise.reps ?? 0), 0)
  const duration = body.durationSeconds
  if (typeof duration !== 'number' || !Number.isInteger(duration) || duration < 0 ||
    duration > Math.ceil((Date.now() - run.startedAt) / 1000) + 5 ||
    body.exercisesCompleted !== exercises.length || body.setsCompleted !== sets ||
    body.repsCompleted !== reps) return json({ error: 'Invalid workout results.' }, 400)
  await db.prepare(`UPDATE workout_runs SET status = 'completed', completed_at = ?,
    duration_seconds = ?, exercises_completed = ?, sets_completed = ?, reps_completed = ?
    WHERE id = ? AND user_id = ? AND profile_id = ? AND status = 'active'`)
    .bind(Date.now(), duration, exercises.length, sets, reps, run.id, userId, profileId).run()
  const saved = await db.prepare(`SELECT ${columns} FROM workout_runs
    WHERE id = ? AND user_id = ? AND profile_id = ?`).bind(run.id, userId, profileId).first<Run>()
  return saved?.status === 'completed' ? json(publicRun(saved))
    : json({ error: 'This workout is no longer active.' }, 409)
}
