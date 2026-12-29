UPDATE exercises
SET sprite_config = json_set(sprite_config, '$.duration', 800)
WHERE id = 'sprint';
