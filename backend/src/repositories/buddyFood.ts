import { all, statement } from '../lib/database'
import { now } from '../lib/dates'

// 応募・選考の更新直後、同じD1バッチで呼ぶ。競合時の0件更新では発生させない。
// 通信再試行・同じ応募の再保存でも1件だけ。設定OFF中の新規イベントは作らない。
export function enqueueBuddyFood(db: D1Database, uid: string, applicationId: string) {
  return statement(db, `INSERT INTO buddy_food_events(application_id,created_at)
    SELECT a.id,? FROM applications a JOIN companies c ON c.id=a.company_id
    JOIN user_settings s ON s.user_id=c.user_id
    WHERE a.id=? AND c.user_id=? AND a.status='rejected' AND s.events_enabled=1 AND changes()=1
    ON CONFLICT(application_id) DO NOTHING`, now(), applicationId, uid)
}

// 訂正で不採用ではなくなった場合は、未消化の演出だけを取り消す。
export function cancelPendingBuddyFood(db: D1Database, uid: string, applicationId: string) {
  return statement(db, `DELETE FROM buddy_food_events
    WHERE application_id=? AND consumed_at IS NULL AND changes()=1
    AND EXISTS (SELECT 1 FROM applications a JOIN companies c ON c.id=a.company_id
      WHERE a.id=buddy_food_events.application_id AND c.user_id=? AND a.status<>'rejected')`, applicationId, uid)
}

export function pendingBuddyFood(db: D1Database, uid: string) {
  return all(db, `SELECT a.id AS application_id,a.application_label,c.id AS company_id,
      c.name AS company_name,c.character_id
    FROM buddy_food_events f JOIN applications a ON a.id=f.application_id
    JOIN companies c ON c.id=a.company_id JOIN user_settings s ON s.user_id=c.user_id
    WHERE c.user_id=? AND a.status='rejected' AND f.consumed_at IS NULL AND s.events_enabled=1
    ORDER BY f.created_at,a.id`, uid)
}

// 食べさせても企業・選考履歴は更新しない。本人の未消化イベントにだけ原子的に反映する。
export function consumeBuddyFood(db: D1Database, uid: string, applicationId: string) {
  return statement(db, `UPDATE buddy_food_events SET consumed_at=?
    WHERE application_id=? AND consumed_at IS NULL
    AND EXISTS (SELECT 1 FROM applications a JOIN companies c ON c.id=a.company_id
      JOIN user_settings s ON s.user_id=c.user_id
      WHERE a.id=buddy_food_events.application_id AND c.user_id=? AND a.status='rejected' AND s.events_enabled=1)`,
    now(), applicationId, uid).run()
}
