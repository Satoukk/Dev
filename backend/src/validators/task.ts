import type { Row } from '../lib/database'
import { bad } from '../lib/errors'
import { now } from '../lib/dates'
import { date, read, text } from '../lib/validation'
import { ownApplication, ownCompany } from '../repositories/ownership'

export async function taskFields(db: D1Database, uid: string, input: Row, old: Row = {}) {
  const get = (key: string) => read(input, old, key)
  let company = text(get('company_id'), 128)
  const application = text(get('application_id'), 128)
  if (application) {
    const parent = await ownApplication(db, uid, application)
    if (company && company !== parent.company_id) bad('応募と企業が一致しません')
    company = parent.company_id
  }
  if (company) await ownCompany(db, uid, company)
  if ('completed' in input && typeof input.completed !== 'boolean') bad('完了状態を確認してください')
  return {
    title: text(get('title'), 200, true),
    company_id: company,
    application_id: application,
    due_on: date(get('due_on')),
    memo: text(get('memo'), 2000),
    completed_at: 'completed' in input ? input.completed ? old.completed_at ?? now() : null : old.completed_at ?? null,
  }
}
