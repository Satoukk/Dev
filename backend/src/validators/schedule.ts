import { now } from '../lib/dates'
import { bad } from '../lib/errors'
import { events } from '../lib/constants'
import { choice, date, read, text, time } from '../lib/validation'
import type { Row } from '../lib/database'
import { ownApplication, ownCompany } from '../repositories/ownership'

export async function scheduleFields(db: D1Database, uid: string, body: Row, old: Row = {}) {
  const get = (key: string) => read(body, old, key)
  let company = text(get('company_id'), 128)
  const application = text(get('application_id'), 128)

  if (application) {
    const parent = await ownApplication(db, uid, application)
    if ('companyId' in body && company && company !== parent.company_id) bad('応募と企業が一致しません')
    company = parent.company_id
  }
  if (company) await ownCompany(db, uid, company)

  const start = time(get('start_time'))
  const end = time(get('end_time'))
  if (start && end && end <= start) bad('終了時刻は開始時刻より後にしてください')

  if ('completed' in body && typeof body.completed !== 'boolean') bad('完了状態を確認してください')
  return {
    ...('completed' in body ? { completed_at: body.completed ? old.completed_at ?? now() : null } : {}),
    company_id: company,
    application_id: application,
    title: text(get('title'), 200, true),
    event_type: choice(get('event_type'), events),
    scheduled_on: date(get('scheduled_on'), true),
    start_time: start,
    end_time: end,
    memo: text(get('memo'), 2000),
  }
}
