CREATE TABLE profile_settings (
  user_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT 'man' CHECK (avatar IN ('man','lady','boy','girl')),
  pin_hash TEXT,
  pin_salt TEXT,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, profile_id)
);
