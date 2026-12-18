import { one } from '../lib/database'

// 必ずログイン済みのUIDと一緒に検索し、他ユーザーのデータを返さない。
export function ownCompany(db: D1Database, uid: string, id: string) {
  return one(db, 'SELECT * FROM companies WHERE id=? AND user_id=?', id, uid)
}

export function ownApplication(db: D1Database, uid: string, id: string) {
  return one(db,
    'SELECT a.* FROM applications a JOIN companies c ON c.id=a.company_id WHERE a.id=? AND c.user_id=?',
    id, uid)
}

export function ownStep(db: D1Database, uid: string, id: string) {
  return one(db,
    'SELECT s.* FROM selection_steps s JOIN applications a ON a.id=s.application_id JOIN companies c ON c.id=a.company_id WHERE s.id=? AND c.user_id=?',
    id, uid)
}
