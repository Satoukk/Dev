import { Hono } from 'hono'
import type { Env } from '../types'
import { body, ok } from '../lib/http'
import { all, insert, one, stamp, statement, update } from '../lib/database'
import { now, days } from '../lib/dates'
import { bad } from '../lib/errors'
import { date } from '../lib/validation'
import { scheduleFields } from '../validators/schedule'

const app = new Hono<Env>()

app.get('/', async c => {
  const from = date(c.req.query('from'), true)!
  const to = date(c.req.query('to'), true)!
  if (from > to || days(from, to) > 366) bad('期間を確認してください（最大366日）')

  return ok(c, await all(c.env.devpath_db,
    'SELECT * FROM schedules WHERE user_id=? AND scheduled_on BETWEEN ? AND ? ORDER BY scheduled_on,start_time,id',
    c.get('uid'), from, to))
})

app.post('/', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const schedule = { ...stamp(), user_id: uid, ...await scheduleFields(db, uid, await body(c)) }
  await insert(db, 'schedules', schedule).run()
  return ok(c, schedule, 201)
})

app.patch('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const schedule = await one(db, 'SELECT * FROM schedules WHERE id=? AND user_id=?', c.req.param('id'), uid)
  await update(db, 'schedules', {
    ...await scheduleFields(db, uid, await body(c), schedule), updated_at: now(),
  }, 'id=? AND user_id=?', schedule.id, uid).run()
  return ok(c, await one(db, 'SELECT * FROM schedules WHERE id=? AND user_id=?', schedule.id, uid))
})

app.delete('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const schedule = await one(db, 'SELECT * FROM schedules WHERE id=? AND user_id=?', c.req.param('id'), uid)
  await statement(db, 'DELETE FROM schedules WHERE id=? AND user_id=?', schedule.id, uid).run()
  return c.body(null, 204)
})

export default app
