import { Hono } from 'hono'
import type { Env } from '../types'
import { body, ok } from '../lib/http'
import { ApiError, bad } from '../lib/errors'
import { now } from '../lib/dates'
import { statement, one, update } from '../lib/database'
import type { Row } from '../lib/database'
import { read, text } from '../lib/validation'
import { processDeletion } from '../services/deletion'

const users = new Hono<Env>()
const settings = new Hono<Env>()

users.post('/me/initialize', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const timestamp = now()

  await db.batch([
    statement(db, 'INSERT OR IGNORE INTO users(id,created_at,updated_at) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM account_deletion_jobs WHERE user_id=?)',
      uid, timestamp, timestamp, uid),
    statement(db, 'INSERT OR IGNORE INTO user_settings(user_id,created_at,updated_at) SELECT id,?,? FROM users WHERE id=?',
      timestamp, timestamp, uid),
  ])

  return ok(c, await one(db, 'SELECT * FROM users WHERE id=?', uid))
})

users.get('/me', async c => {
  return ok(c, await one(c.env.devpath_db, 'SELECT * FROM users WHERE id=?', c.get('uid')))
})

users.patch('/me', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const old = await one(db, 'SELECT * FROM users WHERE id=?', uid)
  const input = await body(c)
  const year = read(input, old, 'graduation_year')

  if (year !== null && (!Number.isInteger(year) || year < 2000 || year > 2200)) {
    bad('卒業予定年は2000〜2200年です')
  }

  await update(db, 'users', {
    display_name: text(read(input, old, 'display_name'), 50),
    graduation_year: year,
    updated_at: now(),
  }, 'id=?', uid).run()

  return ok(c, await one(db, 'SELECT * FROM users WHERE id=?', uid))
})

users.delete('/me', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')

  if (Date.now() / 1000 - c.get('authTime') > 300) {
    throw new ApiError(401, 'RECENT_LOGIN_REQUIRED', '再ログインしてください')
  }
  if (!c.env.FIREBASE_SERVICE_ACCOUNT_EMAIL || !c.env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY) {
    throw new ApiError(503, 'ADMIN_NOT_CONFIGURED', '退会処理の管理設定が必要です')
  }

  const timestamp = now()
  await statement(db,
    'INSERT OR IGNORE INTO account_deletion_jobs(id,user_id,created_at,updated_at) VALUES(?,?,?,?)',
    crypto.randomUUID(), uid, timestamp, timestamp).run()

  await processDeletion(c.env, uid)

  const job = await one(db, 'SELECT status FROM account_deletion_jobs WHERE user_id=?', uid)
  if (job.status === 'completed') return c.body(null, 204)
  return c.json({ data: { status: job.status } }, 202)
})

// SQLiteの0/1をAPIで使用するbooleanに変換する。
function formatSettings(row: Row) {
  return { ...row, events_enabled: !!row.events_enabled, animations_enabled: !!row.animations_enabled, reminders_enabled: !!row.reminders_enabled }
}

settings.get('/', async c => {
  const row = await one(c.env.devpath_db, 'SELECT * FROM user_settings WHERE user_id=?', c.get('uid'))
  return ok(c, formatSettings(row))
})

settings.patch('/', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const old = formatSettings(await one(db, 'SELECT * FROM user_settings WHERE user_id=?', uid))
  const input = await body(c)

  const events = read(input, old, 'events_enabled')
  const animations = read(input, old, 'animations_enabled')
  const reminders = read(input, old, 'reminders_enabled')
  if (typeof events !== 'boolean' || typeof animations !== 'boolean' || typeof reminders !== 'boolean') bad('設定はtrue/falseで指定してください')

  await update(db, 'user_settings', {
    events_enabled: Number(events),
    animations_enabled: Number(animations),
    reminders_enabled: Number(reminders),
    updated_at: now(),
  }, 'user_id=?', uid).run()

  return ok(c, formatSettings(await one(db, 'SELECT * FROM user_settings WHERE user_id=?', uid)))
})

export { users, settings }
