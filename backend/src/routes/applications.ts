import { Hono } from 'hono'
import type { Env } from '../types'
import { body, ok } from '../lib/http'
import { all, stamp, statement, update } from '../lib/database'
import { now, today } from '../lib/dates'
import { conflict } from '../lib/errors'
import { ownApplication, ownStep } from '../repositories/ownership'
import { upcomingApplicationSchedules } from '../repositories/schedules'
import { pendingResultsSql } from '../repositories/pendingResults'
import { applicationFields, stepFields } from '../validators/application'
import { rejectApplication, summarizeApplication } from '../services/applicationRules'
import { applicationEmotion, stepEmotion } from '../services/resultEvents'
import { insertSelectionStep, updateSelectionStep, validatePendingResult } from '../services/stepWrites'

const app = new Hono<Env>()
const steps = new Hono<Env>()

app.get('/pending-results', async c => {
  return ok(c, await all(c.env.devpath_db, pendingResultsSql, c.get('uid'), today()))
})

app.get('/:id', async c => {
  const application = await ownApplication(c.env.devpath_db, c.get('uid'), c.req.param('id'))
  return ok(c, summarizeApplication(application))
})

app.patch('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const application = await ownApplication(db, uid, c.req.param('id'))
  const input = await body(c)
  if (Object.hasOwn(input, 'expectedStatus') && input.expectedStatus !== application.status) {
    conflict('すでに応募状態が更新されています。再読み込みしてください')
  }
  const fields = applicationFields(input, application)
  const result = await update(db, 'applications', { ...fields, updated_at: now() },
    'id=? AND updated_at=? AND status=?', application.id, application.updated_at, application.status).run()

  if (!result.meta.changes) conflict('他の操作で更新されました。再読み込みしてください')
  const saved = await ownApplication(db, uid, application.id)
  return ok(c, {
    ...summarizeApplication(saved),
    emotion_event: saved.status === fields.status
      ? applicationEmotion(application.status, fields.status, input.correction) : null,
  })
})

app.delete('/:id', async c => {
  const db = c.env.devpath_db
  const application = await ownApplication(db, c.get('uid'), c.req.param('id'))
  await statement(db, 'DELETE FROM applications WHERE id=?', application.id).run()
  return c.body(null, 204)
})

app.get('/:id/schedules', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const application = await ownApplication(db, uid, c.req.param('id'))
  return ok(c, await upcomingApplicationSchedules(db, uid, application.id, today()))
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
  const operations = [insertSelectionStep(db, application, step)]
  if (step.result === 'failed') operations.push(rejectApplication(db, application, input))
  const written = await db.batch(operations)
  if (!written[0].meta.changes) conflict('他の操作で更新されました。再読み込みしてください')
  const saved = await ownStep(db, uid, step.id)
  return ok(c, {
    ...saved,
    emotion_event: saved.result === step.result
      ? stepEmotion(application.status, 'pending', step.result, input.correction) : null,
  }, 201)
})

steps.patch('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const step = await ownStep(db, uid, c.req.param('id'))
  const application = await ownApplication(db, uid, step.application_id)
  const input = await body(c)
  const fields = stepFields(input, step)
  validatePendingResult(application, step, input, fields)
  const operations = [updateSelectionStep(db, application, step, fields)]

  if (fields.result === 'failed' && step.result !== 'failed') {
    operations.push(rejectApplication(db, application, input))
  }
  const written = await db.batch(operations)
  if (!written[0].meta.changes) conflict('他の操作で更新されました。再読み込みしてください')
  const saved = await ownStep(db, uid, step.id)
  return ok(c, {
    ...saved,
    emotion_event: saved.result === fields.result
      ? stepEmotion(application.status, step.result, fields.result, input.correction) : null,
  })
})

steps.delete('/:id', async c => {
  const db = c.env.devpath_db
  const step = await ownStep(db, c.get('uid'), c.req.param('id'))
  await statement(db, 'DELETE FROM selection_steps WHERE id=?', step.id).run()
  return c.body(null, 204)
})

export { steps }
export default app
