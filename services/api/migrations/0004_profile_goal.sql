ALTER TABLE profile_settings ADD COLUMN goal TEXT
  CHECK (goal IS NULL OR goal IN ('build-muscle','lose-weight','improve-fitness','get-healthier'));
