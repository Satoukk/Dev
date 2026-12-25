import { all } from '../lib/database'

// Every query starts from the authenticated user's data.
export function interviewRecords(db: D1Database, uid: string, query: string, companyId: string | null) {
  const filter = companyId ? ' AND c.id=?' : ''
  return all(db, `SELECT s.*,a.application_label,c.name AS company_name,c.id AS company_id
    FROM selection_steps s JOIN applications a ON a.id=s.application_id JOIN companies c ON c.id=a.company_id
    WHERE c.user_id=? AND instr(lower(s.step_name||' '||COALESCE(s.questions_text,'')||' '||COALESCE(s.answers_text,'')||' '||COALESCE(s.memo,'')),lower(?))>0${filter}
    ORDER BY s.performed_on DESC,s.id`, uid, query, ...(companyId ? [companyId] : []))
}
export function exportRecords(db: D1Database, uid: string) {
  return Promise.all([
    all(db, 'SELECT * FROM companies WHERE user_id=? ORDER BY created_at,id', uid),
    all(db, 'SELECT a.* FROM applications a JOIN companies c ON a.company_id=c.id WHERE c.user_id=? ORDER BY a.applied_on,a.id', uid),
    all(db, 'SELECT s.* FROM selection_steps s JOIN applications a ON a.id=s.application_id JOIN companies c ON c.id=a.company_id WHERE c.user_id=? ORDER BY s.application_id,s.sort_order', uid),
    all(db, 'SELECT * FROM schedules WHERE user_id=? ORDER BY scheduled_on,id', uid),
    all(db, 'SELECT x.* FROM company_conditions x JOIN companies c ON c.id=x.company_id WHERE c.user_id=? ORDER BY x.company_id', uid),
    all(db, 'SELECT * FROM tasks WHERE user_id=? ORDER BY due_on,id', uid),
  ])
}
export function analyticsRecords(db: D1Database, uid: string, from: string, to: string, type: string | null) {
  const typeFilter = type ? ' AND a.application_type=?' : ''
  const args = [uid, from, to, ...(type ? [type] : [])]
  return Promise.all([
    all(db, `SELECT a.status,COUNT(*) AS count,COUNT(DISTINCT a.company_id) AS company_count
      FROM applications a JOIN companies c ON a.company_id=c.id WHERE c.user_id=? AND a.applied_on BETWEEN ? AND ?${typeFilter} GROUP BY a.status`, ...args),
    all(db, `SELECT COUNT(DISTINCT a.company_id) AS count FROM applications a JOIN companies c ON a.company_id=c.id
      WHERE c.user_id=? AND a.applied_on BETWEEN ? AND ?${typeFilter}`, ...args),
    all(db, `SELECT s.step_name,s.result,COUNT(*) AS count FROM selection_steps s JOIN applications a ON a.id=s.application_id JOIN companies c ON c.id=a.company_id
      WHERE c.user_id=? AND a.applied_on BETWEEN ? AND ?${typeFilter} GROUP BY s.step_name,s.result ORDER BY s.step_name,s.result`, ...args),
  ])
}
