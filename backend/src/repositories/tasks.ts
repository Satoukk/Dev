import { all, insert, one, statement, update } from '../lib/database'
import type { Row } from '../lib/database'

export function listTasks(db: D1Database, uid: string) {
  return all(db, 'SELECT t.*,c.name AS company_name FROM tasks t LEFT JOIN companies c ON c.id=t.company_id WHERE t.user_id=? ORDER BY t.completed_at IS NOT NULL,t.due_on IS NULL,t.due_on,t.created_at DESC,t.id', uid)
}
export function deadlineTasks(db: D1Database, uid: string, date: string) {
  return all(db, 'SELECT t.*,c.name AS company_name FROM tasks t LEFT JOIN companies c ON c.id=t.company_id WHERE t.user_id=? AND t.completed_at IS NULL AND t.due_on<=? ORDER BY t.due_on,t.id', uid, date)
}
export function ownTask(db: D1Database, uid: string, id: string) {
  return one(db, 'SELECT * FROM tasks WHERE user_id=? AND id=?', uid, id)
}
export function insertTask(db: D1Database, row: Row) {
  return insert(db, 'tasks', row).run()
}
export function updateTask(db: D1Database, uid: string, id: string, fields: Row) {
  return update(db, 'tasks', fields, 'user_id=? AND id=?', uid, id).run()
}
export function deleteTask(db: D1Database, uid: string, id: string) {
  return statement(db, 'DELETE FROM tasks WHERE user_id=? AND id=?', uid, id).run()
}
