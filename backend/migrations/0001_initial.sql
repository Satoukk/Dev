-- Migration number: 0001 	 2026-11-26T11:13:42.635Z

-- ==========================================
-- DevPath 初期データベース
-- Cloudflare D1 / SQLite
-- ==========================================


-- 1. ユーザーテーブル
CREATE TABLE users (
    id TEXT PRIMARY KEY NOT NULL,
    display_name TEXT,
    graduation_year INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    CHECK (
        display_name IS NULL
        OR length(trim(display_name)) BETWEEN 1 AND 50
    ),
    CHECK (
        graduation_year IS NULL
        OR graduation_year BETWEEN 2000 AND 2200
    )
);


-- 2. 企業テーブル
CREATE TABLE companies (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    character_id TEXT NOT NULL,
    room_code TEXT,
    website_url TEXT,
    industry TEXT,
    job_type TEXT,
    memo TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CHECK (length(trim(name)) BETWEEN 1 AND 200),
    CHECK (length(character_id) BETWEEN 1 AND 40),
    CHECK (
        room_code IS NULL
        OR room_code IN (
            'first_choice',
            'second_choice',
            'interested',
            'applied'
        )
    )
);


-- 3. 応募テーブル
CREATE TABLE applications (
    id TEXT PRIMARY KEY NOT NULL,
    company_id TEXT NOT NULL,
    application_label TEXT NOT NULL,
    application_type TEXT NOT NULL,
    position_name TEXT,
    applied_on TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'in_progress',
    ended_on TEXT,
    memo TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    FOREIGN KEY (company_id)
        REFERENCES companies(id)
        ON DELETE CASCADE,

    CHECK (length(trim(application_label)) BETWEEN 1 AND 100),

    CHECK (
        application_type IN (
            'main',
            'internship',
            'other'
        )
    ),

    CHECK (
        status IN (
            'in_progress',
            'offered',
            'rejected',
            'withdrawn'
        )
    ),

    CHECK (
        (status = 'in_progress' AND ended_on IS NULL)
        OR
        (status != 'in_progress' AND ended_on IS NOT NULL)
    ),

    CHECK (
        ended_on IS NULL OR ended_on >= applied_on
    )
);


-- 4. 選考テーブル
CREATE TABLE selection_steps (
    id TEXT PRIMARY KEY NOT NULL,
    application_id TEXT NOT NULL,
    step_name TEXT NOT NULL,
    sort_order INTEGER NOT NULL,
    result TEXT NOT NULL DEFAULT 'pending',
    performed_on TEXT,
    result_on TEXT,
    questions_text TEXT,
    answers_text TEXT,
    memo TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    FOREIGN KEY (application_id)
        REFERENCES applications(id)
        ON DELETE CASCADE,

    UNIQUE (application_id, sort_order),

    CHECK (length(trim(step_name)) BETWEEN 1 AND 100),
    CHECK (sort_order >= 1),
    CHECK (result IN ('pending', 'passed', 'failed')),
    CHECK (length(questions_text) <= 5000),
    CHECK (length(answers_text) <= 5000),
    CHECK (length(memo) <= 2000)
);


-- 5. スケジュールテーブル
CREATE TABLE schedules (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    company_id TEXT,
    application_id TEXT,
    title TEXT NOT NULL,
    event_type TEXT NOT NULL,
    scheduled_on TEXT NOT NULL,
    start_time TEXT,
    end_time TEXT,
    memo TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    FOREIGN KEY (company_id)
        REFERENCES companies(id)
        ON DELETE CASCADE,

    FOREIGN KEY (application_id)
        REFERENCES applications(id)
        ON DELETE SET NULL,

    CHECK (length(trim(title)) BETWEEN 1 AND 200),

    CHECK (
        event_type IN (
            'interview',
            'info_session',
            'es_deadline',
            'other'
        )
    ),

    CHECK (
        start_time IS NULL
        OR end_time IS NULL
        OR end_time > start_time
    )
);


-- 6. ユーザー設定テーブル
CREATE TABLE user_settings (
    user_id TEXT PRIMARY KEY NOT NULL,
    events_enabled INTEGER NOT NULL DEFAULT 1,
    animations_enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CHECK (events_enabled IN (0, 1)),
    CHECK (animations_enabled IN (0, 1))
);


-- 7. アカウント削除ジョブテーブル
CREATE TABLE account_deletion_jobs (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'pending',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    next_retry_at TEXT,
    last_error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    completed_at TEXT,

    CHECK (
        status IN (
            'pending',
            'deleting_d1',
            'deleting_firebase',
            'retry_wait',
            'completed'
        )
    ),

    CHECK (attempt_count >= 0),

    CHECK (
        status != 'completed'
        OR completed_at IS NOT NULL
    )
);


-- ==========================================
-- インデックス
-- ==========================================

CREATE INDEX idx_companies_user_name
    ON companies(user_id, name);

CREATE INDEX idx_companies_user_room
    ON companies(user_id, room_code);

CREATE INDEX idx_applications_company_date
    ON applications(company_id, applied_on DESC);

CREATE INDEX idx_schedules_user_date
    ON schedules(user_id, scheduled_on);

CREATE INDEX idx_schedules_company
    ON schedules(company_id);

CREATE INDEX idx_schedules_application
    ON schedules(application_id);

CREATE INDEX idx_jobs_status_retry
    ON account_deletion_jobs(status, next_retry_at);


-- ==========================================
-- スケジュールの整合性チェック
-- ==========================================

CREATE TRIGGER schedules_validate_insert
BEFORE INSERT ON schedules
BEGIN
    SELECT RAISE(ABORT, 'Invalid company owner')
    WHERE NEW.company_id IS NOT NULL
    AND NOT EXISTS (
        SELECT 1 FROM companies
        WHERE id = NEW.company_id
        AND user_id = NEW.user_id
    );

    SELECT RAISE(ABORT, 'Invalid application')
    WHERE NEW.application_id IS NOT NULL
    AND NOT EXISTS (
        SELECT 1
        FROM applications a
        JOIN companies c ON c.id = a.company_id
        WHERE a.id = NEW.application_id
        AND a.company_id = NEW.company_id
        AND c.user_id = NEW.user_id
    );
END;


CREATE TRIGGER schedules_validate_update
BEFORE UPDATE ON schedules
BEGIN
    SELECT RAISE(ABORT, 'Invalid company owner')
    WHERE NEW.company_id IS NOT NULL
    AND NOT EXISTS (
        SELECT 1 FROM companies
        WHERE id = NEW.company_id
        AND user_id = NEW.user_id
    );

    SELECT RAISE(ABORT, 'Invalid application')
    WHERE NEW.application_id IS NOT NULL
    AND NOT EXISTS (
        SELECT 1
        FROM applications a
        JOIN companies c ON c.id = a.company_id
        WHERE a.id = NEW.application_id
        AND a.company_id = NEW.company_id
        AND c.user_id = NEW.user_id
    );
END;
