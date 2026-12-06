INSERT INTO exercises (
  id, name, muscle_group, equipment, difficulty, primary_muscles, secondary_muscles,
  instructions, form_tips, media_prefix, sprite_config
) VALUES (
  'vertical-hopps', 'Vertical Hops', 'Legs', 'Bodyweight', 'Beginner',
  '["Calves"]', '["Quadriceps","Glutes","Hamstrings","Core"]',
  '["Stand tall with your feet about hip-width apart and your arms relaxed by your sides.","Soften your knees and push through the balls of both feet to hop straight up.","Land gently on both feet with soft knees, then reset and repeat at a controlled pace."]',
  '["Keep each hop small and controlled, with your torso upright.","Land quietly with your knees tracking in the same direction as your toes.","Keep your feet beneath you rather than traveling forward or sideways.","Use a comfortable jump height and pause between hops if needed."]',
  'workouts/vertical-hopps',
  '{"frameCount":2,"frameWidth":887,"frameHeight":887,"duration":800,"reverse":false,"loop":true}'
);
