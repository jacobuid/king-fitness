ALTER TABLE exercises ADD COLUMN sprite_config TEXT
  CHECK (sprite_config IS NULL OR json_valid(sprite_config));

INSERT INTO exercises (
  id, name, muscle_group, equipment, difficulty, primary_muscles, secondary_muscles,
  instructions, form_tips, media_prefix, sprite_config
) VALUES (
  'lateral-shuffle', 'Lateral Shuffle', 'Legs', 'Bodyweight', 'Beginner',
  '["Glutes","Quadriceps"]', '["Hamstrings","Calves","Core","Hip adductors"]',
  '["Start with your feet about shoulder-width apart, knees bent, hips back, and chest lifted.","Push off your trailing foot and step sideways with your leading foot.","Bring your trailing foot toward your leading foot without crossing your feet or bringing them all the way together.","Take a few controlled steps, then change direction. Stay low and keep facing forward."]',
  '["Keep your knees soft and tracking with your toes.","Keep your feet apart and avoid crossing your legs.","Stay balanced over your feet rather than leaning to the side.","Start slowly and keep each step controlled."]',
  'workouts/lateral-shuffle',
  '{"frameCount":4,"frameWidth":543,"frameHeight":724,"duration":1000,"reverse":false,"loop":true}'
);
