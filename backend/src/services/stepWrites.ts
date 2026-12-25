import { now, today } from '../lib/dates'
import { statement, update } from '../lib/database'
import type { Row } from '../lib/database'
import { bad, conflict } from '../lib/errors'

// 応募の状態・選考の内容が読み取り後に変わっていたら上書きしない。
// 親応募も同じバッチで更新されるため、古い画面からの再保存や競合に対応できる。
export function insertSelectionStep(db: D1Database, application: Row, step: Row) {
  return statement(db,
    `INSERT INTO selection_steps
       (id,application_id,step_name,result,performed_on,result_on,questions_text,answers_text,memo,created_at,updated_at,sort_order)
     SELECT ?,?,?,?,?,?,?,?,?,?,?,COALESCE(MAX(sort_order),0)+1
     FROM selection_steps WHERE application_id=?
     HAVING EXISTS (SELECT 1 FROM applications WHERE id=? AND status=? AND updated_at=?)`,
    step.id, application.id, step.step_name, step.result, step.performed_on, step.result_on,
    step.questions_text, step.answers_text, step.memo, step.created_at, step.updated_at,
    application.id, application.id, application.status, application.updated_at)
}

export function updateSelectionStep(db: D1Database, application: Row, step: Row, fields: Row) {
  return update(db, 'selection_steps', { ...fields, updated_at: now() },
    'id=? AND updated_at=? AND result=? AND EXISTS (SELECT 1 FROM applications WHERE id=? AND status=? AND updated_at=?)',
    step.id, step.updated_at, step.result, application.id, application.status, application.updated_at)
}

export function validatePendingResult(application: Row, step: Row, input: Row, fields: Row) {
  if (input.onlyIfPending !== true) return
  if (step.result !== 'pending' || application.status !== 'in_progress') {
    conflict('すでに結果が更新されています。再読み込みしてください')
  }
  if (Object.hasOwn(input, 'expectedPerformedOn')) {
    if (!step.performed_on || step.performed_on !== input.expectedPerformedOn || step.performed_on > today()) {
      conflict('選考の実施日が変更されています。再読み込みしてください')
    }
    if (!['passed', 'failed'].includes(fields.result) || !fields.result_on
      || fields.result_on < step.performed_on || fields.result_on > today()) {
      bad('実施日から今日までの結果判明日を指定してください')
    }
  }
}
