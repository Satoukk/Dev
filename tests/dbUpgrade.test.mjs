import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'

const backendRoot = new URL('../backend/src/', import.meta.url).href
const hook = registerHooks({
  resolve(specifier, context, next) {
    const extensionless = context.parentURL?.startsWith(backendRoot)
      && /^\.\.?\//.test(specifier) && !/\.[cm]?[jt]s$/.test(specifier)
    return next(extensionless ? specifier + '.ts' : specifier, context)
  },
})
const { listSchedules, deadlineSchedules, upcomingApplicationSchedules } = await import('../backend/src/repositories/schedules.ts')
const { listTasks, deadlineTasks, insertTask } = await import('../backend/src/repositories/tasks.ts')
const { one } = await import('../backend/src/lib/database.ts')
const { isDatabaseSchemaMismatch } = await import('../backend/src/lib/errors.ts')
hook.deregister()

const timestamp = '2026-12-26T00:00:00Z'
const day = '2026-12-26'

function applyMigration(sqlite, filename) {
  sqlite.exec(readFileSync(new URL('../backend/migrations/' + filename, import.meta.url), 'utf8'))
}

function oldDatabase(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())
  applyMigration(sqlite, '0001_initial.sql')
  for (const uid of ['me', 'other']) {
    sqlite.prepare('INSERT INTO users(id,created_at,updated_at) VALUES(?,?,?)').run(uid, timestamp, timestamp)
    sqlite.prepare('INSERT INTO user_settings(user_id,created_at,updated_at) VALUES(?,?,?)').run(uid, timestamp, timestamp)
  }
  sqlite.prepare('INSERT INTO companies(id,user_id,name,character_id,created_at,updated_at) VALUES(?,?,?,?,?,?)')
    .run('company', 'me', '既存企業', 'cat', timestamp, timestamp)
  sqlite.prepare('INSERT INTO applications(id,company_id,application_label,application_type,applied_on,created_at,updated_at) VALUES(?,?,?,?,?,?,?)')
    .run('application', 'company', '本選考', 'main', day, timestamp, timestamp)
  for (const [id, uid, company, application] of [['old', 'me', 'company', 'application'], ['private', 'other', null, null]]) {
    sqlite.prepare('INSERT INTO schedules(id,user_id,company_id,application_id,title,event_type,scheduled_on,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(id, uid, company, application, '面接', 'interview', day, timestamp, timestamp)
  }
  const db = {
    prepare(sql) {
      return {
        bind(...args) {
          const statement = sqlite.prepare(sql)
          return {
            first: async () => statement.get(...args) ?? null,
            all: async () => ({ results: statement.all(...args) }),
            run: async () => ({ meta: { changes: statement.run(...args).changes } }),
          }
        },
      }
    },
  }
  return { sqlite, db }
}

test('旧DBでは予定・カレンダー・ToDo・通知の取得が失敗し、スキーマ不一致と識別できる', async t => {
  const { db } = oldDatabase(t)
  for (const query of [
    () => listSchedules(db, 'me', '2026-12-01', '2026-12-31'),
    () => listTasks(db, 'me'),
    () => deadlineTasks(db, 'me', '2026-12-29'),
    () => deadlineSchedules(db, 'me', day, '2026-12-27', '2026-12-29'),
    () => one(db, 'SELECT reminders_enabled FROM user_settings WHERE user_id=?', 'me'),
  ]) {
    await assert.rejects(query, error => isDatabaseSchemaMismatch(error))
  }
})

test('既存DBを更新すると予定・カレンダー・ToDo・通知取得が復旧し、データと所有者条件を維持する', async t => {
  const { sqlite, db } = oldDatabase(t)
  for (const migration of ['0002_workflow.sql', '0003_company_conditions.sql', '0004_reflections.sql']) {
    applyMigration(sqlite, migration)
  }
  const schedules = await listSchedules(db, 'me', '2026-12-01', '2026-12-31')
  assert.deepEqual(schedules.map(schedule => schedule.id), ['old'])
  assert.equal(schedules[0].title, '面接')
  assert.equal(schedules[0].selection_step_id, null)
  assert.equal(schedules[0].completed_at, null)
  assert.deepEqual((await upcomingApplicationSchedules(db, 'me', 'application', day)).map(schedule => schedule.id), ['old'])
  assert.deepEqual((await deadlineSchedules(db, 'me', day, '2026-12-27', '2026-12-29')).map(schedule => schedule.id), ['old'])
  assert.equal((await one(db, 'SELECT reminders_enabled FROM user_settings WHERE user_id=?', 'me')).reminders_enabled, 1)
  assert.deepEqual(await listTasks(db, 'me'), [])

  for (const [id, uid] of [['task', 'me'], ['private-task', 'other']]) {
    await insertTask(db, { id, user_id: uid, title: 'ES', due_on: day, created_at: timestamp, updated_at: timestamp })
  }
  assert.deepEqual((await listTasks(db, 'me')).map(task => task.id), ['task'])
  assert.deepEqual((await deadlineTasks(db, 'me', '2026-12-29')).map(task => task.id), ['task'])
  assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), [])
})

test('D1の入れ子のスキーマエラーを識別し、認証・制約エラーとは区別する', () => {
  assert.equal(isDatabaseSchemaMismatch(new Error('D1_ERROR: no such table: tasks: SQLITE_ERROR')), true)
  assert.equal(isDatabaseSchemaMismatch(new Error('D1_ERROR', { cause: new Error('no such column: schedule_id') })), true)
  assert.equal(isDatabaseSchemaMismatch(new Error('table schedules has no column named completed_at')), true)
  assert.equal(isDatabaseSchemaMismatch(new Error('FOREIGN KEY constraint failed')), false)
  assert.equal(isDatabaseSchemaMismatch(new Error('UNAUTHORIZED')), false)
  assert.equal(isDatabaseSchemaMismatch(undefined), false)
})
