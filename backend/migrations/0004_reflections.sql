CREATE TABLE reflections (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recorded_on TEXT NOT NULL,
  mood TEXT NOT NULL CHECK (mood IN ('good','neutral','tired','difficult')),
  memo TEXT CHECK (memo IS NULL OR length(memo)<=2000),
  achievement TEXT CHECK (achievement IS NULL OR length(achievement)<=500),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, recorded_on)
);
CREATE INDEX idx_reflections_user_date ON reflections(user_id,recorded_on DESC);
