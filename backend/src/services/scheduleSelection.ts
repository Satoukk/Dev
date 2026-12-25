import { ownSchedule, createInterviewStep, linkInterviewStep } from '../repositories/schedules'
import { ownApplication, ownStep } from '../repositories/ownership'
import { bad, conflict } from '../lib/errors'
import { now, today } from '../lib/dates'
import { stamp } from '../lib/database'
import type { Row } from '../lib/database'
import { text } from '../lib/validation'

export async function recordInterview(db: D1Database, uid: string, id: string, input: Row) {
  const schedule = await ownSchedule(db, uid, id)
  if (schedule.selection_step_id) return ownStep(db, uid, schedule.selection_step_id)
  if (schedule.event_type !== 'interview' || !schedule.application_id || schedule.scheduled_on > today()) {
    bad('応募に紐づく実施済みの面接予定を選択してください')
  }
  if (input.confirmed !== true) bad('面接を実施したことを確認してください')
  const application = await ownApplication(db, uid, schedule.application_id)
  const stepId = text(input.stepId, 128)
  if (stepId) {
    const step = await ownStep(db, uid, stepId)
    if (step.application_id !== application.id || step.performed_on !== schedule.scheduled_on || step.schedule_id) {
      bad('同じ応募・実施日の未連携選考を指定してください')
    }
    await linkInterviewStep(db, uid, schedule, stepId, now())
  } else {
    if (application.status !== 'in_progress') conflict('終了済みの応募には新しい結果待ち選考を登録できません')
    const name = text(input.stepName, 100, true)
    await createInterviewStep(db, uid, schedule, { ...stamp(), name })
  }
  const saved = await ownSchedule(db, uid, id)
  if (!saved.selection_step_id || (stepId && saved.selection_step_id !== stepId)) conflict('予定または選考が変更されています。再読み込みしてください')
  return ownStep(db, uid, saved.selection_step_id)
}
