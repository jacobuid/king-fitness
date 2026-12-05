ALTER TABLE profile_settings ADD COLUMN weight_lb REAL
  CHECK (weight_lb IS NULL OR (weight_lb >= 1 AND weight_lb <= 2000));
ALTER TABLE profile_settings ADD COLUMN height_inches REAL
  CHECK (height_inches IS NULL OR (height_inches >= 1 AND height_inches <= 120));
ALTER TABLE profile_settings ADD COLUMN age INTEGER
  CHECK (age IS NULL OR (age >= 1 AND age <= 130));
ALTER TABLE profile_settings ADD COLUMN measurement_unit TEXT NOT NULL DEFAULT 'imperial'
  CHECK (measurement_unit IN ('imperial', 'metric'));
