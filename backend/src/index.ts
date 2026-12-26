import { Hono } from 'hono'
import type { Env, Bindings } from './types'
import { ApiError, isDatabaseSchemaMismatch } from './lib/errors'
import { auth } from './middleware/auth'
import companies from './routes/companies'
import applications, { steps } from './routes/applications'
import schedules from './routes/schedules'
import tasks from './routes/tasks'
import reminders from './routes/reminders'
import records from './routes/records'
import reflections from './routes/reflections'
import { users, settings } from './routes/users'
import { retryDeletions } from './services/deletion'

const app = new Hono<Env>({ strict: false })

app.onError((error, c) => {
  if (error instanceof ApiError) {
    return c.json({ error: { code: error.code, message: error.message } }, error.status)
  }
  if (isDatabaseSchemaMismatch(error)) {
    return c.json({ error: {
      code: 'DB_SCHEMA_MISMATCH',
      message: 'データベースの構成がアプリと一致していません。データベースを更新してから再試行してください。',
    } }, 503)
  }
  if (/UNIQUE constraint|FOREIGN KEY constraint|CHECK constraint|Invalid application|Invalid company owner/.test(error.message)) {
    return c.json({ error: { code: 'CONFLICT', message: 'データの整合性を確認してください' } }, 409)
  }
  return c.json({ error: { code: 'INTERNAL_ERROR', message: '処理に失敗しました' } }, 500)
})

app.use('/api/v1/*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'no-store')
})
app.use('/api/v1/*', auth)

app.route('/api/v1/users', users)
app.route('/api/v1/settings', settings)
app.route('/api/v1/companies', companies)
app.route('/api/v1/applications', applications)
app.route('/api/v1/steps', steps)
app.route('/api/v1/schedules', schedules)
app.route('/api/v1/tasks', tasks)
app.route('/api/v1/reminders', reminders)
app.route('/api/v1/records', records)
app.route('/api/v1/reflections', reflections)

app.notFound(c => c.json({ error: { code: 'NOT_FOUND', message: '対象が見つかりません' } }, 404))

export default {
  fetch: app.fetch,
  scheduled(_event: ScheduledController, env: Bindings, ctx: ExecutionContext) {
    ctx.waitUntil(retryDeletions(env))
  },
}
