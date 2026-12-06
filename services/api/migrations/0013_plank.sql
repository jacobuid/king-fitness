INSERT INTO exercises (
  id, name, muscle_group, equipment, difficulty, primary_muscles, secondary_muscles,
  instructions, form_tips, media_prefix, sprite_config
) VALUES (
  'plank', 'Plank', 'Core', 'Bodyweight', 'Beginner',
  '["Abdominals","Obliques"]', '["Shoulders","Glutes","Quadriceps"]',
  '["Place your forearms on the floor with your elbows beneath your shoulders.","Extend your legs behind you and support your body on your forearms and toes.","Brace your abdomen and squeeze your glutes to keep your body in a straight line from head to heels.","Hold the position while breathing steadily, then lower your knees to finish."]',
  '["Keep your hips level rather than letting them sag or lifting them too high.","Keep your neck neutral and look toward the floor.","Press your forearms into the floor and keep your shoulders stable.","Choose a hold duration that lets you maintain good form. Lower your knees to make the hold easier."]',
  'workouts/plank',
  '{"frameCount":1,"frameWidth":1774,"frameHeight":887,"duration":1000,"reverse":false,"loop":false}'
);
