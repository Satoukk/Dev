-- 不採用イベントの消化状態。応募・企業・ユーザー削除時は連鎖削除する。
-- 既存の不採用は再演出せず、以後の新しい不採用にだけ登録する。
CREATE TABLE buddy_food_events (
    application_id TEXT PRIMARY KEY NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    consumed_at TEXT
);
CREATE INDEX idx_buddy_food_pending ON buddy_food_events(consumed_at, created_at);
