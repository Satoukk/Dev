import { all, one } from '../lib/database'

export function buddySettings(db: D1Database, uid: string) {
  return one(db, 'SELECT events_enabled,animations_enabled FROM user_settings WHERE user_id=?', uid)
}

export async function recordedMood(db: D1Database, uid: string, day: string) {
  const rows = await all(db, 'SELECT mood FROM reflections WHERE user_id=? AND recorded_on=?', uid, day)
  return rows[0]?.mood ?? null
}

export async function recentBuddyResult(db: D1Database, uid: string, from: string, to: string) {
  // 記録日を基準にする。会社名や面接メモは相棒のAPIに含めない。
  const rows = await all(db, `SELECT kind FROM (
    SELECT a.status AS kind, a.ended_on AS occurred_on, a.updated_at, 1 AS priority
    FROM applications a JOIN companies c ON c.id=a.company_id
    WHERE c.user_id=? AND a.status IN ('offered','rejected') AND a.ended_on BETWEEN ? AND ?
    UNION ALL
    SELECT CASE WHEN s.result='passed' THEN 'passed' ELSE 'rejected' END AS kind,
      s.result_on AS occurred_on,s.updated_at,0 AS priority
    FROM selection_steps s JOIN applications a ON a.id=s.application_id JOIN companies c ON c.id=a.company_id
    WHERE c.user_id=? AND s.result IN ('passed','failed') AND s.result_on BETWEEN ? AND ?
  ) ORDER BY occurred_on DESC,updated_at DESC,priority DESC,kind LIMIT 1`, uid, from, to, uid, from, to)
  return rows[0]?.kind ?? null
}
