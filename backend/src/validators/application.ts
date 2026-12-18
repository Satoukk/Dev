import { bad } from '../lib/errors'
import { today } from '../lib/dates'
import { statuses, types, results } from '../lib/constants'
import { choice, date, read, text } from '../lib/validation'
import type { Row } from '../lib/database'

export function applicationFields(body: Row, old: Row = {}) {
  const get = (key: string) => read(body, old, key)
  const applied = date(get('applied_on'), true)!
  if (applied > today()) bad('応募日は今日以前にしてください')

  const status = choice(get('status') ?? 'in_progress', statuses)!
  const ended = status === 'in_progress' ? null : status === old.status ? old.ended_on : today()
  if (ended && ended < applied) bad('応募日が終了日より後です')

  return {
    application_label: text(get('application_label'), 100, true),
    application_type: choice(get('application_type'), types),
    position_name: text(get('position_name'), 100),
    applied_on: applied,
    status,
    ended_on: ended,
    memo: text(get('memo'), 2000),
  }
}

export function stepFields(body: Row, old: Row = {}) {
  const get = (key: string) => read(body, old, key)
  return {
    step_name: text(get('step_name'), 100, true),
    result: choice(get('result') ?? 'pending', results),
    performed_on: date(get('performed_on')),
    result_on: date(get('result_on')),
    questions_text: text(get('questions_text'), 5000),
    answers_text: text(get('answers_text'), 5000),
    memo: text(get('memo'), 2000),
  }
}
