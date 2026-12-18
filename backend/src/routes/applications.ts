import { Hono } from 'hono'
import type { Env } from '../types'
import { body, ok } from '../lib/http'
import { all, stamp, statement, update } from '../lib/database'
import { now } from '../lib/dates'
import { conflict } from '../lib/errors'
import { ownApplication, ownStep } from '../repositories/ownership'
import { applicationFields, stepFields } from '../validators/application'
import { rejectApplication, summarizeApplication } from '../services/applicationRules'

const app = new Hono<Env>()
const steps = new Hono<Env>()

app.get('/:id', async c => {
  const application = await ownApplication(c.env.devpath_db, c.get('uid'), c.req.param('id'))
  return ok(c, summarizeApplication(application))
})

app.patch('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const application = await ownApplication(db, uid, c.req.param('id'))
  const fields = applicationFields(await body(c), application)
  const result = await update(db, 'applications', { ...fields, updated_at: now() },
    'id=? AND updated_at=?', application.id, application.updated_at).run()

  if (!result.meta.changes) conflict('他の操作で更新されました。再読み込みしてください')
  return ok(c, summarizeApplication(await ownApplication(db, uid, application.id)))
})

app.delete('/:id', async c => {
  const db = c.env.devpath_db
  const application = await ownApplication(db, c.get('uid'), c.req.param('id'))
  await statement(db, 'DELETE FROM applications WHERE id=?', application.id).run()
  return c.body(null, 204)
})

app.get('/:id/steps', async c => {
  const db = c.env.devpath_db
  const application = await ownApplication(db, c.get('uid'), c.req.param('id'))
  return ok(c, await all(db,
    'SELECT * FROM selection_steps WHERE application_id=? ORDER BY sort_order', application.id))
})

app.post('/:id/steps', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const application = await ownApplication(db, uid, c.req.param('id'))
  const input = await body(c)
  const step = { ...stamp(), application_id: application.id, ...stepFields(input) }
  const insertStep = statement(db,
    'INSERT INTO selection_steps (id,application_id,step_name,result,performed_on,result_on,questions_text,answers_text,memo,created_at,updated_at,sort_order) SELECT ?,?,?,?,?,?,?,?,?,?,?,COALESCE(MAX(sort_order),0)+1 FROM selection_steps WHERE application_id=?',
    step.id, application.id, step.step_name, step.result, step.performed_on, step.result_on,
    step.questions_text, step.answers_text, step.memo, step.created_at, step.updated_at, application.id)
  const operations = [insertStep]

  if (step.result === 'failed') operations.push(rejectApplication(db, application, input))
  await db.batch(operations)
  return ok(c, await ownStep(db, uid, step.id), 201)
})

steps.patch('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const step = await ownStep(db, uid, c.req.param('id'))
  const application = await ownApplication(db, uid, step.application_id)
  const input = await body(c)
  const fields = stepFields(input, step)
  const operations = [update(db, 'selection_steps', { ...fields, updated_at: now() }, 'id=?', step.id)]

  if (fields.result === 'failed' && step.result !== 'failed') {
    operations.push(rejectApplication(db, application, input))
  }
  await db.batch(operations)
  return ok(c, await ownStep(db, uid, step.id))
})

steps.delete('/:id', async c => {
  const db = c.env.devpath_db
  const step = await ownStep(db, c.get('uid'), c.req.param('id'))
  await statement(db, 'DELETE FROM selection_steps WHERE id=?', step.id).run()
  return c.body(null, 204)
})

export { steps }
export default app
