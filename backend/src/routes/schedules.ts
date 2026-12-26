import { Hono } from 'hono'
import type { Env } from '../types'
import { body, ok } from '../lib/http'
import { insert, stamp } from '../lib/database'
import { now, days } from '../lib/dates'
import { bad } from '../lib/errors'
import { date } from '../lib/validation'
import { scheduleFields } from '../validators/schedule'
import { listSchedules, ownSchedule, removeSchedule, updateSchedule } from '../repositories/schedules'
import { recordInterview } from '../services/scheduleSelection'

const app = new Hono<Env>()

app.get('/', async c => {
  const from = date(c.req.query('from'), true)!
  const to = date(c.req.query('to'), true)!
  if (from > to || days(from, to) > 366) bad('期間を確認してください（最大366日）')
  return ok(c, await listSchedules(c.env.devpath_db, c.get('uid'), from, to))
})

app.post('/', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const schedule = { ...stamp(), user_id: uid, ...await scheduleFields(db, uid, await body(c)) }
  await insert(db, 'schedules', schedule).run()
  return ok(c, schedule, 201)
})

app.get('/:id', async c => ok(c, await ownSchedule(c.env.devpath_db, c.get('uid'), c.req.param('id'))))

app.post('/:id/selection', async c => ok(c, await recordInterview(
  c.env.devpath_db, c.get('uid'), c.req.param('id'), await body(c)), 201))

app.patch('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const schedule = await ownSchedule(db, uid, c.req.param('id'))
  const fields = await scheduleFields(db, uid, await body(c), schedule)
  if (schedule.selection_step_id && (fields.application_id !== schedule.application_id || fields.event_type !== schedule.event_type)) {
    bad('選考と連携済みの予定は応募・区分を変更できません。選考記録は予定を削除しても残ります')
  }
  await updateSchedule(db, uid, schedule.id, { ...fields, updated_at: now() })
  return ok(c, await ownSchedule(db, uid, schedule.id))
})

app.delete('/:id', async c => {
  const uid = c.get('uid')
  const schedule = await ownSchedule(c.env.devpath_db, uid, c.req.param('id'))
  await removeSchedule(c.env.devpath_db, uid, schedule.id)
  return c.body(null, 204)
})

export default app
