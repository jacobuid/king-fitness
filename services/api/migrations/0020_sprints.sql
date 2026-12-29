INSERT INTO exercises (
  id, name, muscle_group, equipment, difficulty, primary_muscles, secondary_muscles,
  instructions, form_tips, media_prefix, sprite_config
) VALUES (
  'sprint', 'Sprints', 'Legs', 'Bodyweight', 'Intermediate',
  '["Glutes","Hamstrings","Quadriceps"]', '["Calves","Hip flexors","Core","Shoulders"]',
  '["Start in a staggered stance with your knees bent and your weight balanced over the balls of your feet.","Lean forward slightly from your ankles, brace your core, and push firmly off the ground.","Drive your knees forward and pump your bent arms front to back as you accelerate.","Keep your foot strikes underneath your body and use quick, powerful ground contacts.","Ease down to a jog or walk at the end of the interval rather than stopping abruptly."]',
  '["Warm up first and build speed gradually.","Keep your shoulders relaxed and your gaze forward.","Drive your arms forward and back rather than across your chest.","Avoid reaching far ahead with your feet or overstriding.","Use a clear, level running area with room to slow down."]',
  'workouts/sprint',
  '{"frameCount":4,"frameWidth":543,"frameHeight":724,"duration":600,"reverse":false,"loop":true}'
);
