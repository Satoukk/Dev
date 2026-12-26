-- Existing data remains unchanged. A schedule can be linked to at most one selection record.
ALTER TABLE selection_steps ADD COLUMN schedule_id TEXT REFERENCES schedules(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX idx_selection_steps_schedule ON selection_steps(schedule_id) WHERE schedule_id IS NOT NULL;
ALTER TABLE schedules ADD COLUMN completed_at TEXT;
ALTER TABLE user_settings ADD COLUMN reminders_enabled INTEGER NOT NULL DEFAULT 1 CHECK (reminders_enabled IN (0, 1));

CREATE TRIGGER linked_schedule_application_guard
BEFORE UPDATE OF application_id ON schedules
WHEN NEW.application_id IS NOT NULL AND NEW.application_id IS NOT OLD.application_id
AND EXISTS (SELECT 1 FROM selection_steps WHERE schedule_id=OLD.id)
BEGIN
  SELECT RAISE(ABORT, 'Invalid application');
END;

CREATE TRIGGER linked_schedule_step_insert
BEFORE INSERT ON selection_steps
WHEN NEW.schedule_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Invalid application') WHERE NOT EXISTS (
    SELECT 1 FROM schedules WHERE id=NEW.schedule_id AND application_id=NEW.application_id AND event_type='interview'
  );
END;

CREATE TRIGGER linked_schedule_step_update
BEFORE UPDATE OF schedule_id ON selection_steps
WHEN NEW.schedule_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Invalid application') WHERE NOT EXISTS (
    SELECT 1 FROM schedules WHERE id=NEW.schedule_id AND application_id=NEW.application_id AND event_type='interview'
  );
END;

CREATE TABLE tasks (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id TEXT REFERENCES companies(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
  due_on TEXT,
  memo TEXT CHECK (memo IS NULL OR length(memo)<=2000),
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_tasks_user_due ON tasks(user_id, completed_at, due_on);
CREATE INDEX idx_tasks_company ON tasks(company_id);
CREATE INDEX idx_tasks_application ON tasks(application_id);

CREATE TRIGGER tasks_validate_insert BEFORE INSERT ON tasks
BEGIN
  SELECT RAISE(ABORT, 'Invalid company owner') WHERE NEW.company_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM companies WHERE id=NEW.company_id AND user_id=NEW.user_id);
  SELECT RAISE(ABORT, 'Invalid application') WHERE NEW.application_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM applications a JOIN companies c ON c.id=a.company_id
      WHERE a.id=NEW.application_id AND a.company_id=NEW.company_id AND c.user_id=NEW.user_id);
END;
CREATE TRIGGER tasks_validate_update BEFORE UPDATE ON tasks
BEGIN
  SELECT RAISE(ABORT, 'Invalid company owner') WHERE NEW.company_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM companies WHERE id=NEW.company_id AND user_id=NEW.user_id);
  SELECT RAISE(ABORT, 'Invalid application') WHERE NEW.application_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM applications a JOIN companies c ON c.id=a.company_id
      WHERE a.id=NEW.application_id AND a.company_id=NEW.company_id AND c.user_id=NEW.user_id);
END;
