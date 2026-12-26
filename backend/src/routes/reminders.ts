import { Hono } from 'hono'
import type { Env } from '../types'
import { ok } from '../lib/http'
import { today } from '../lib/dates'
import { one } from '../lib/database'
import { deadlineTasks } from '../repositories/tasks'
import { deadlineSchedules } from '../repositories/schedules'

const app = new Hono<Env>()
app.get('/', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const settings = await one(db, 'SELECT reminders_enabled FROM user_settings WHERE user_id=?', uid)
  if (!settings.reminders_enabled) return ok(c, { enabled: false, tasks: [], schedules: [] })
  const day = today()
  const dayPlus = (n: number) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10)
  const [tasks, schedules] = await Promise.all([deadlineTasks(db, uid, dayPlus(3)), deadlineSchedules(db, uid, day, dayPlus(1), dayPlus(3))])
  return ok(c, { enabled: true, tasks, schedules })
})
export default app
