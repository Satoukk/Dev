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

// 選考の書き込み直後に同じD1バッチで実行する。
// changes()で直前の選考更新が競合して0件だった場合は親応募を変更しない。
export function rejectApplication(db: D1Database, application: Row, body: Row) {
  if (['offered', 'withdrawn'].includes(application.status) && body.confirmRejection !== true) {
    conflict('内定・辞退済みの応募を不合格に変更するには確認が必要です')
  }

  return statement(db,
    "UPDATE applications SET status='rejected', ended_on=CASE WHEN status='rejected' THEN ended_on ELSE ? END, updated_at=? WHERE id=? AND changes()=1",
    today(), now(), application.id)
}
