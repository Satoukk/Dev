import { all, one, statement, update } from '../lib/database'
import type { Row } from '../lib/database'

const scheduleSelect = 'SELECT s.*, (SELECT id FROM selection_steps WHERE schedule_id=s.id) AS selection_step_id FROM schedules s'
export function ownSchedule(db: D1Database, uid: string, id: string) {
  return one(db, scheduleSelect + ' WHERE s.id=? AND s.user_id=?', id, uid)
}

export function listSchedules(db: D1Database, uid: string, from: string, to: string) {
  return all(db, scheduleSelect + ' WHERE s.user_id=? AND s.scheduled_on BETWEEN ? AND ? ORDER BY s.scheduled_on,s.start_time,s.id', uid, from, to)
}

export function deadlineSchedules(db: D1Database, uid: string, date: string, tomorrow: string, soon: string) {
  return all(db, scheduleSelect + ` WHERE s.user_id=? AND s.completed_at IS NULL AND (
    (s.event_type='interview' AND s.scheduled_on BETWEEN ? AND ? AND NOT EXISTS(SELECT 1 FROM selection_steps WHERE schedule_id=s.id))
    OR (s.event_type='es_deadline' AND s.scheduled_on<=?))
    ORDER BY s.scheduled_on,s.start_time,s.id`, uid, date, tomorrow, soon)
}

export function updateSchedule(db: D1Database, uid: string, id: string, fields: Row) {
  return update(db, 'schedules', fields, 'id=? AND user_id=?', id, uid).run()
}

export function removeSchedule(db: D1Database, uid: string, id: string) {
  return statement(db, 'DELETE FROM schedules WHERE id=? AND user_id=?', id, uid).run()
}

// Unique schedule_id + conditional insert protects against parallel registration.
export function createInterviewStep(db: D1Database, uid: string, schedule: Row, step: Row) {
  return statement(db, `INSERT INTO selection_steps
    (id,application_id,step_name,result,performed_on,created_at,updated_at,sort_order,schedule_id)
    SELECT ?,s.application_id,?,'pending',s.scheduled_on,?,?,
      (SELECT COALESCE(MAX(sort_order),0)+1 FROM selection_steps WHERE application_id=s.application_id),s.id
    FROM schedules s JOIN applications a ON a.id=s.application_id JOIN companies c ON c.id=a.company_id
    WHERE s.id=? AND s.user_id=? AND c.user_id=? AND s.application_id=? AND s.scheduled_on=?
      AND s.event_type='interview' AND a.status='in_progress'
      AND NOT EXISTS(SELECT 1 FROM selection_steps WHERE schedule_id=s.id)`,
    step.id, step.name, step.created_at, step.updated_at, schedule.id, uid, uid, schedule.application_id, schedule.scheduled_on).run()
}

export function linkInterviewStep(db: D1Database, uid: string, schedule: Row, stepId: string, timestamp: string) {
  return statement(db, `UPDATE selection_steps SET schedule_id=?,updated_at=?
    WHERE id=? AND application_id=? AND performed_on=? AND schedule_id IS NULL
    AND EXISTS(SELECT 1 FROM schedules s JOIN applications a ON a.id=s.application_id
      JOIN companies c ON c.id=a.company_id WHERE s.id=? AND s.user_id=? AND c.user_id=? AND s.application_id=?
      AND s.scheduled_on=? AND s.event_type='interview')
    AND NOT EXISTS(SELECT 1 FROM selection_steps WHERE schedule_id=?)`,
    schedule.id, timestamp, stepId, schedule.application_id, schedule.scheduled_on,
    schedule.id, uid, uid, schedule.application_id, schedule.scheduled_on, schedule.id).run()
}

export function upcomingApplicationSchedules(db: D1Database, uid: string, applicationId: string, day: string) {
  return all(db, scheduleSelect + ' WHERE s.user_id=? AND s.application_id=? AND s.scheduled_on>=? AND s.completed_at IS NULL ORDER BY s.scheduled_on,s.start_time,s.id LIMIT 10', uid, applicationId, day)
}
