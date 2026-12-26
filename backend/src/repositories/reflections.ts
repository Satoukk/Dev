import { all, one, statement } from '../lib/database'
import type { Row } from '../lib/database'
export function listReflections(db: D1Database, uid: string) {
  return all(db, 'SELECT * FROM reflections WHERE user_id=? ORDER BY recorded_on DESC', uid)
}
export function ownReflection(db: D1Database, uid: string, day: string) {
  return one(db, 'SELECT * FROM reflections WHERE user_id=? AND recorded_on=?', uid, day)
}
export function saveReflection(db: D1Database, uid: string, row: Row) {
  return statement(db, `INSERT INTO reflections(id,user_id,recorded_on,mood,memo,achievement,created_at,updated_at)
  VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id,recorded_on) DO UPDATE SET mood=excluded.mood,memo=excluded.memo,
  achievement=excluded.achievement,updated_at=excluded.updated_at`, row.id, uid, row.recorded_on,row.mood,row.memo,row.achievement,row.created_at,row.updated_at).run()
}
export function removeReflection(db: D1Database, uid: string, day: string) {
  return statement(db, 'DELETE FROM reflections WHERE user_id=? AND recorded_on=?',uid,day).run()
}
