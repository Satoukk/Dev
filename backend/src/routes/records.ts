import { Hono } from 'hono'
import type { Env } from '../types'
import { ok } from '../lib/http'
import { choice, date, text } from '../lib/validation'
import { bad } from '../lib/errors'
import { analyticsRecords, exportRecords, interviewRecords } from '../repositories/records'
import { types } from '../lib/constants'
import { loadBuddyContext } from '../services/buddy'

const app = new Hono<Env>()
app.get('/buddy-context', async c => ok(c, await loadBuddyContext(c.env.devpath_db, c.get('uid'))))
app.get('/interviews', async c => ok(c, await interviewRecords(c.env.devpath_db, c.get('uid'),
  text(c.req.query('search'), 300) ?? '', text(c.req.query('company'), 128))))
app.get('/export', async c => {
  const [companies, applications, steps, schedules, conditions, tasks] = await exportRecords(c.env.devpath_db, c.get('uid'))
  return ok(c, { companies, applications, steps, schedules, conditions, tasks })
})
app.get('/analytics', async c => {
  const from = date(c.req.query('from'), true)!
  const to = date(c.req.query('to'), true)!
  if (from > to) bad('期間を確認してください')
  const type = choice(c.req.query('type'), types, true)
  const [applications, companies, steps] = await analyticsRecords(c.env.devpath_db, c.get('uid'), from, to, type)
  return ok(c, { applications, companyCount: companies[0]?.count ?? 0, steps })
})
export default app
