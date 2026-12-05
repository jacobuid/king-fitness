CREATE TABLE exercises (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  equipment TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  primary_muscles TEXT NOT NULL CHECK (json_valid(primary_muscles)),
  secondary_muscles TEXT NOT NULL CHECK (json_valid(secondary_muscles)),
  instructions TEXT NOT NULL CHECK (json_valid(instructions)),
  form_tips TEXT NOT NULL CHECK (json_valid(form_tips)),
  media_prefix TEXT NOT NULL
);

INSERT INTO exercises VALUES (
  'air-squats', 'Air Squats', 'Legs', 'Bodyweight', 'Beginner',
  '["Quadriceps","Glutes"]', '["Hamstrings","Core","Calves"]',
  '["Stand with your feet about shoulder-width apart and toes turned slightly out.","Brace your core. Bend your hips and knees, sitting down between your feet. Reach your arms forward for balance.","Lower as far as you can comfortably control while keeping your heels down and your chest lifted.","Push through your whole foot to stand tall. Straighten your hips and knees without leaning back."]',
  '["Keep your knees tracking in the same direction as your toes.","Keep your heels grounded and your weight balanced across each foot.","Maintain a neutral back and move with control.","Use a comfortable range of motion. Stop if the movement causes pain."]',
  'workouts/air-squats'
);

CREATE TABLE exercise_favorites (
  user_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL REFERENCES exercises(id),
  PRIMARY KEY (user_id, profile_id, exercise_id)
);

CREATE TABLE workout_plans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX workout_plans_profile ON workout_plans(user_id, profile_id);

CREATE TABLE plan_exercises (
  plan_id TEXT NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL REFERENCES exercises(id),
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (plan_id, exercise_id)
);
