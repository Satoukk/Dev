import { days, now, today } from '../lib/dates'
import { conflict } from '../lib/errors'
import { statement } from '../lib/database'
import type { Row } from '../lib/database'

export function summarizeApplication(application: Row) {
  return {
    ...application,
    elapsed_days: days(application.applied_on, application.ended_on ?? today()),
  }
}

// 選考を不合格に変更するとき、応募側も同じD1バッチで更新する。
export function rejectApplication(db: D1Database, application: Row, body: Row) {
  if (['offered', 'withdrawn'].includes(application.status) && body.confirmRejection !== true) {
    conflict('内定・辞退済みの応募を不合格に変更するには確認が必要です')
  }

  return statement(db,
    "UPDATE applications SET status='rejected', ended_on=CASE WHEN status='rejected' THEN ended_on ELSE ? END, updated_at=? WHERE id=?",
    today(), now(), application.id)
}
