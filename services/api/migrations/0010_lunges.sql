INSERT INTO exercises (
  id, name, muscle_group, equipment, difficulty, primary_muscles, secondary_muscles,
  instructions, form_tips, media_prefix, sprite_config
) VALUES (
  'lunges', 'Lunges', 'Legs', 'Bodyweight', 'Beginner',
  '["Quadriceps","Glutes"]', '["Hamstrings","Calves","Core","Lower back","Hip stabilizers"]',
  '["Stand tall with your feet about hip-width apart and your hands on your hips.","Step forward with one foot, keeping enough space between your feet to balance.","Bend both knees and lower your back knee toward the floor. Keep your front heel grounded and your torso upright.","Push through your front foot to return to standing, then repeat with the other leg."]',
  '["Keep your front knee tracking in the same direction as your toes.","Keep your feet on two parallel tracks rather than a single tightrope.","Brace your core and lower with control, without leaning forward or arching your back.","Use a comfortable depth and keep your rear knee from striking the floor."]',
  'workouts/lunges',
  '{"frameCount":5,"frameWidth":434.4,"frameHeight":724,"duration":3000,"reverse":false,"loop":true,"frameSequence":[3,1,2,3,4,5]}'
);
