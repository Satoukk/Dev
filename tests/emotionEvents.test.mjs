import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { applicationEmotion, stepEmotion } from '../backend/src/services/resultEvents.ts'
import { pendingResultsSql } from '../backend/src/repositories/pendingResults.ts'
import { emotionPresentation } from '../frontend/src/features/applications/emotionPresentation.ts'
import { today } from '../backend/src/lib/dates.ts'

const backendRoot = new URL('../backend/src/', import.meta.url).href
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.startsWith(backendRoot) && /^\.\.?\//.test(specifier) && !/\.[cm]?[jt]s$/.test(specifier)) {
      return nextResolve(specifier + '.ts', context)
    }
    return nextResolve(specifier, context)
  },
})
const { insertSelectionStep, updateSelectionStep, validatePendingResult } = await import('../backend/src/services/stepWrites.ts')
const { rejectApplication } = await import('../backend/src/services/applicationRules.ts')
const { stepFields } = await import('../backend/src/validators/application.ts')
const { ownStep } = await import('../backend/src/repositories/ownership.ts')
hook.deregister()

const timestamp = '2025-11-01T00:00:00Z'
const migration = readFileSync(new URL('../backend/migrations/0001_initial.sql', import.meta.url), 'utf8')

function fixture(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())
  sqlite.exec(migration)
  const addUser = sqlite.prepare('INSERT INTO users (id,created_at,updated_at) VALUES (?,?,?)')
  addUser.run('me', timestamp, timestamp)
  addUser.run('other', timestamp, timestamp)
  const addCompany = sqlite.prepare('INSERT INTO companies (id,user_id,name,character_id,created_at,updated_at) VALUES (?,?,?,?,?,?)')
  addCompany.run('c1', 'me', '企業A', 'rabbit', timestamp, timestamp)
  addCompany.run('c2', 'other', '他ユーザーの企業', 'cat', timestamp, timestamp)
  const addApp = sqlite.prepare('INSERT INTO applications (id,company_id,application_label,application_type,applied_on,status,ended_on,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
  for (const [id, company, status] of [['a1', 'c1', 'in_progress'], ['a2', 'c1', 'offered'], ['a3', 'c2', 'in_progress'], ['a4', 'c1', 'in_progress']]) {
    addApp.run(id, company, '本選考', 'main', '2025-11-01', status, status === 'offered' ? '2025-11-05' : null, timestamp, timestamp)
  }

  const addStep = sqlite.prepare('INSERT INTO selection_steps (id,application_id,step_name,sort_order,result,performed_on,questions_text,memo,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
  for (const [id, application, order, result, performed] of [
    ['due', 'a1', 1, 'pending', '2025-11-02'],
    ['today', 'a1', 2, 'pending', today()],
    ['future', 'a1', 3, 'pending', '2200-01-01'],
    ['missing', 'a1', 4, 'pending', null],
    ['done', 'a1', 5, 'passed', '2025-11-03'],
    ['closed', 'a2', 1, 'pending', '2025-11-03'],
    ['other', 'a3', 1, 'pending', '2025-11-03'],
  ]) addStep.run(id, application, '一次面接', order, result, performed, '質問を保持', 'メモを保持', timestamp, timestamp)

  // 実SQLiteでD1のprepare/bind/batchを模倣。バッチは一つのトランザクション。
  const db = {
    prepare(sql) {
      return {
        bind(...args) {
          const statement = sqlite.prepare(sql)
          return {
            first: async () => statement.get(...args) ?? null,
            run: () => ({ meta: { changes: statement.run(...args).changes } }),
          }
        },
      }
    },
    batch(operations) {
      sqlite.exec('BEGIN')
      try {
        const result = operations.map(operation => operation.run())
        sqlite.exec('COMMIT')
        return result
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  }
  const app = id => sqlite.prepare('SELECT * FROM applications WHERE id=?').get(id)
  const step = id => sqlite.prepare('SELECT * FROM selection_steps WHERE id=?').get(id)
  const pending = uid => sqlite.prepare(pendingResultsSql).all(uid, today())
  return { sqlite, db, app, step, pending }
}

test('実際の新規結果だけが通過・内定・不採用イベントになる', () => {
  assert.equal(applicationEmotion('in_progress', 'offered', false), 'offered')
  assert.equal(applicationEmotion('in_progress', 'rejected', false), 'rejected')
  assert.equal(stepEmotion('in_progress', 'pending', 'passed', false), 'passed')
  assert.equal(stepEmotion('in_progress', 'pending', 'failed', false), 'rejected')
  assert.equal(applicationEmotion('in_progress', 'withdrawn', false), null)
  for (const status of ['offered', 'rejected', 'withdrawn']) {
    assert.equal(applicationEmotion(status, 'offered', false), null)
    assert.equal(stepEmotion(status, 'pending', 'failed', false), null)
  }
  for (const result of ['passed', 'failed']) {
    assert.equal(stepEmotion('in_progress', result, 'passed', false), null)
    assert.equal(stepEmotion('in_progress', result, 'failed', false), null)
    assert.equal(stepEmotion('in_progress', 'pending', result, true), null)
  }
  assert.equal(stepEmotion('in_progress', 'pending', 'pending', false), null)
  assert.equal(applicationEmotion('in_progress', 'offered', true), null)
})

test('感情イベントOFFでは表示せず、動画OFFでは演出を静止表示する', () => {
  for (const event of ['passed', 'offered', 'rejected']) {
    assert.equal(emotionPresentation(event, { eventsEnabled: false, animationsEnabled: true }), null)
    assert.equal(emotionPresentation(event, undefined), null)
    const still = emotionPresentation(event, { eventsEnabled: true, animationsEnabled: false })
    assert.equal(still.kind, event)
    assert.equal(still.animate, false)
    assert.ok(still.message && still.description)
    assert.equal(emotionPresentation(event, { eventsEnabled: true, animationsEnabled: true }).animate, true)
  }
  assert.equal(emotionPresentation(null, { eventsEnabled: true, animationsEnabled: true }), null)
  assert.match(emotionPresentation('rejected', { eventsEnabled: true, animationsEnabled: true }).description, /休んで/)
})

test('ホームの確認対象は本人の、実施日が今日以前の結果待ち選考だけ', t => {
  const { pending } = fixture(t)
  const rows = pending('me')
  assert.deepEqual(rows.map(row => row.step_id), ['today', 'due'])
  assert.equal(rows[1].company_name, '企業A')
  assert.equal(rows[1].character_id, 'rabbit')
  assert.equal(rows[1].application_id, 'a1')
  assert.deepEqual(pending('other').map(row => row.step_id), ['other'])
  assert.deepEqual(pending('unknown'), [])
})

test('ホームで通過を保存した選考は確認対象から外れ、質問・メモ・応募状況は保持', t => {
  const { db, app, step, pending } = fixture(t)
  const application = app('a1')
  const old = step('due')
  const input = { result: 'passed', resultOn: today(), onlyIfPending: true, expectedPerformedOn: old.performed_on }
  const fields = stepFields(input, old)
  validatePendingResult(application, old, input, fields)
  assert.equal(db.batch([updateSelectionStep(db, application, old, fields)])[0].meta.changes, 1)
  const saved = step('due')
  assert.equal(stepEmotion(application.status, old.result, saved.result, false), 'passed')
  assert.equal(saved.result, 'passed')
  assert.equal(saved.result_on, today())
  assert.equal(saved.questions_text, old.questions_text)
  assert.equal(saved.memo, old.memo)
  assert.equal(app('a1').status, 'in_progress')
  assert.deepEqual(pending('me').map(row => row.step_id), ['today'])
  assert.throws(() => validatePendingResult(application, saved, input, fields), error => error.status === 409)
})

test('不合格は選考・親応募を同じバッチで更新し、結果を再保存しても演出しない', t => {
  const { db, app, step, pending } = fixture(t)
  const application = app('a1')
  const old = step('due')
  const input = { result: 'failed', resultOn: today(), onlyIfPending: true, expectedPerformedOn: old.performed_on }
  const fields = stepFields(input, old)
  validatePendingResult(application, old, input, fields)
  assert.deepEqual(db.batch([updateSelectionStep(db, application, old, fields), rejectApplication(db, application, input)]).map(result => result.meta.changes), [1, 1])
  assert.equal(step('due').result, 'failed')
  assert.equal(app('a1').status, 'rejected')
  assert.equal(app('a1').ended_on, today())
  assert.equal(stepEmotion(application.status, old.result, 'failed', false), 'rejected')
  assert.equal(stepEmotion(app('a1').status, step('due').result, 'failed', false), null)
  assert.deepEqual(pending('me'), [])
})

test('古い画面からの不合格保存は実際の通過結果・応募状態を上書きしない', t => {
  const { db, app, step } = fixture(t)
  const application = app('a1')
  const old = step('due')
  db.batch([updateSelectionStep(db, application, old, stepFields({ result: 'passed', resultOn: today() }, old))])
  const failed = stepFields({ result: 'failed', resultOn: today() }, old)
  assert.deepEqual(db.batch([updateSelectionStep(db, application, old, failed), rejectApplication(db, application, {})]).map(result => result.meta.changes), [0, 0])
  assert.equal(step('due').result, 'passed')
  assert.equal(app('a1').status, 'in_progress')
})

test('応募状態が競合したときや面接日が変わったときは安全に失敗する', t => {
  const { sqlite, db, app, step } = fixture(t)
  const application = app('a1')
  const old = step('due')
  const input = { result: 'failed', resultOn: today(), onlyIfPending: true, expectedPerformedOn: '2025-11-02' }
  const failed = stepFields(input, old)
  assert.throws(() => validatePendingResult(application, { ...old, performed_on: null }, input, failed), error => error.status === 409)
  assert.throws(() => validatePendingResult(application, old, input, { ...failed, result_on: '2025-11-01' }), error => error.status === 400)
  sqlite.prepare("UPDATE applications SET status='offered', ended_on=?, updated_at=? WHERE id=?").run(today(), 'new', 'a1')
  assert.throws(() => validatePendingResult(app('a1'), old, input, failed), error => error.status === 409)
  assert.deepEqual(db.batch([updateSelectionStep(db, application, old, failed), rejectApplication(db, application, {})]).map(result => result.meta.changes), [0, 0])
  assert.equal(app('a1').status, 'offered')
  assert.equal(step('due').result, 'pending')
})

test('新規選考の登録は順序を維持し、競合した親応募を不採用にしない', t => {
  const { db, app, step, sqlite } = fixture(t)
  const application = app('a4')
  const makeStep = (id, result) => ({ id, ...stepFields({ stepName: '面接', result }), created_at: timestamp, updated_at: timestamp })
  assert.equal(db.batch([insertSelectionStep(db, application, makeStep('new1', 'pending'))])[0].meta.changes, 1)
  assert.equal(step('new1').sort_order, 1)
  assert.equal(db.batch([insertSelectionStep(db, application, makeStep('new2', 'passed'))])[0].meta.changes, 1)
  assert.equal(step('new2').sort_order, 2)
  sqlite.prepare("UPDATE applications SET status='offered', ended_on=?, updated_at=? WHERE id=?").run(today(), 'new', 'a4')
  assert.deepEqual(db.batch([insertSelectionStep(db, application, makeStep('new3', 'failed')), rejectApplication(db, application, {})]).map(result => result.meta.changes), [0, 0])
  assert.equal(step('new3'), undefined)
  assert.equal(app('a4').status, 'offered')
})

test('他ユーザーの選考は結果登録前に拒否される', async t => {
  const { db } = fixture(t)
  await assert.rejects(ownStep(db, 'me', 'other'), error => error.status === 404)
})
