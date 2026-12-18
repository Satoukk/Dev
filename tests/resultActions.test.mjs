import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { NEW_STEP, applicationEventMessage, applicationSavedMessage, pendingSteps, resultEventMessage, resultRequest, resultSavedMessage, selectApplicationTarget, selectPassTarget } from '../frontend/src/features/applications/resultRules.ts'
import { companyListQueries } from '../backend/src/repositories/companyList.ts'
import { today, now } from '../backend/src/lib/dates.ts'

// Workersのbundlerで解決される拡張子省略の内部importをNodeのテストでも解決する。
const backendRoot = new URL('../backend/src/', import.meta.url).href
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.startsWith(backendRoot) && /^\.\.?\//.test(specifier) && !/\.[cm]?[jt]s$/.test(specifier)) {
      return nextResolve(specifier + '.ts', context)
    }
    return nextResolve(specifier, context)
  },
})
const { applicationFields, stepFields } = await import('../backend/src/validators/application.ts')
const { ownApplication, ownStep } = await import('../backend/src/repositories/ownership.ts')
const { update, insert } = await import('../backend/src/lib/database.ts')
const { summarizeApplication } = await import('../backend/src/services/applicationRules.ts')
hook.deregister()

const migration = readFileSync(new URL('../backend/migrations/0001_initial.sql', import.meta.url), 'utf8')
const timestamp = '2025-11-01T00:00:00Z'

function fixture(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())
  sqlite.exec(migration)
  const user = sqlite.prepare('INSERT INTO users (id,created_at,updated_at) VALUES (?,?,?)')
  user.run('me', timestamp, timestamp)
  user.run('other', timestamp, timestamp)
  const company = sqlite.prepare('INSERT INTO companies (id,user_id,name,character_id,room_code,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
  company.run('c1', 'me', 'Company', 'chick', 'first_choice', timestamp, timestamp)
  company.run('c2', 'other', 'Other', 'chick', null, timestamp, timestamp)
  const app = sqlite.prepare('INSERT INTO applications (id,company_id,application_label,application_type,position_name,applied_on,status,ended_on,memo,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
  app.run('older', 'c1', 'インターン', 'internship', '開発', '2025-10-01', 'in_progress', null, '過去の応募', timestamp, timestamp)
  app.run('latest', 'c1', '本選考', 'main', 'エンジニア', '2025-11-01', 'in_progress', null, 'メモを保持', timestamp, timestamp)
  app.run('other-app', 'c2', '本選考', 'main', null, '2025-11-01', 'in_progress', null, null, timestamp, timestamp)

  const step = sqlite.prepare('INSERT INTO selection_steps (id,application_id,step_name,sort_order,result,performed_on,questions_text,answers_text,memo,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
  step.run('s1', 'latest', '書類選考', 1, 'passed', '2025-11-02', null, null, null, timestamp, timestamp)
  step.run('s2', 'latest', '一次面接', 2, 'pending', '2025-11-05', '質問', '回答', '保持するメモ', timestamp, timestamp)
  step.run('s3', 'latest', '二次面接', 3, 'pending', null, null, null, null, timestamp, timestamp)
  step.run('other-step', 'other-app', '一次面接', 1, 'pending', null, null, null, null, timestamp, timestamp)

  // D1と同じprepare/bind/first/runの最小アダプターで実際のSQLiteを操作する。
  const db = {
    prepare(sql) {
      return {
        bind(...args) {
          const statement = sqlite.prepare(sql)
          return {
            first: async () => statement.get(...args) ?? null,
            run: async () => ({ meta: { changes: statement.run(...args).changes } }),
          }
        },
      }
    },
  }
  return { db, sqlite }
}

// PATCH /applications/:id が使う所有者確認、バリデーション、UPDATE、返却処理を再利用。
async function saveApplicationResult(db, id, status = 'offered', uid = 'me', correction = false) {
  const old = await ownApplication(db, uid, id)
  const fields = applicationFields(resultRequest(id, { kind: 'application', status, correction }).data, old)
  const result = await update(db, 'applications', { ...fields, updated_at: now() }, 'id=? AND updated_at=?', old.id, old.updated_at).run()
  assert.equal(result.meta.changes, 1)
  return summarizeApplication(await ownApplication(db, uid, id))
}

function saveOffer(db, id, uid = 'me', correction = false) {
  return saveApplicationResult(db, id, 'offered', uid, correction)
}

function countByStatus(sqlite, status) {
  const queries = companyListQueries({ uid: 'me', search: '', room: 'first_choice', status, page: 1, limit: 20 })
  return sqlite.prepare(queries.countSql).get(...queries.countArgs).total
}

test('内定登録は対象応募の状態と終了日だけを変更し、企業一覧にも反映する', async t => {
  const { db, sqlite } = fixture(t)
  const initial = await ownApplication(db, 'me', 'latest')
  assert.equal(countByStatus(sqlite, 'in_progress'), 1)
  const saved = await saveOffer(db, 'latest')
  assert.equal(saved.status, 'offered')
  assert.equal(saved.ended_on, today())
  for (const key of ['application_label', 'application_type', 'position_name', 'applied_on', 'memo', 'company_id']) {
    assert.equal(saved[key], initial[key])
  }
  assert.equal((await ownApplication(db, 'me', 'older')).status, 'in_progress')
  assert.equal(sqlite.prepare('SELECT room_code FROM companies WHERE id=?').get('c1').room_code, 'first_choice')
  assert.equal(countByStatus(sqlite, 'in_progress'), 0)
  assert.equal(countByStatus(sqlite, 'offered'), 1)
})

test('過去の応募だけを内定に変更した場合、最新応募と企業一覧の状態は変わらない', async t => {
  const { db, sqlite } = fixture(t)
  assert.equal((await saveOffer(db, 'older')).status, 'offered')
  assert.equal((await ownApplication(db, 'me', 'latest')).status, 'in_progress')
  assert.equal(countByStatus(sqlite, 'in_progress'), 1)
  assert.equal(countByStatus(sqlite, 'offered'), 0)
})

test('他ユーザーの応募は内定にできない', async t => {
  const { db, sqlite } = fixture(t)
  await assert.rejects(saveOffer(db, 'other-app'), error => error.status === 404)
  assert.equal(sqlite.prepare('SELECT status FROM applications WHERE id=?').get('other-app').status, 'in_progress')
})

test('訂正の場合も保存され、既に内定の応募は終了日を上書きしない', async t => {
  const { db, sqlite } = fixture(t)
  sqlite.prepare("UPDATE applications SET status='rejected', ended_on='2025-11-03' WHERE id='latest'").run()
  const corrected = await saveOffer(db, 'latest', 'me', true)
  assert.equal(corrected.status, 'offered')
  assert.equal(corrected.ended_on, today())
  sqlite.prepare("UPDATE applications SET ended_on='2025-11-03' WHERE id='latest'").run()
  const repeated = applicationFields(resultRequest('latest', { kind: 'application', status: 'offered', correction: false }).data, await ownApplication(db, 'me', 'latest'))
  assert.equal(repeated.ended_on, '2025-11-03')
})

test('対象の選択を維持し、未指定・削除済みなら最新、応募なしなら未選択にする', () => {
  const latest = { id: 'latest' }
  const older = { id: 'older' }
  assert.equal(selectApplicationTarget([latest, older], ''), latest)
  assert.equal(selectApplicationTarget([latest, older], 'older'), older)
  assert.equal(selectApplicationTarget([latest, older], 'deleted'), latest)
  assert.equal(selectApplicationTarget([], ''), undefined)
})

test('内定・不採用は応募APIへ、通過は選考APIへ正しいリクエストを送る', () => {
  assert.deepEqual(resultRequest('latest', { kind: 'application', status: 'offered', correction: false }), {
    path: '/applications/latest', method: 'PATCH', data: { status: 'offered', correction: false },
  })
  assert.deepEqual(resultRequest('latest', { kind: 'application', status: 'rejected', correction: true }), {
    path: '/applications/latest', method: 'PATCH', data: { status: 'rejected', correction: true },
  })
  const pass = { kind: 'step', stepId: 's2', stepName: '一次面接', resultOn: '2025-11-06', correction: false }
  assert.deepEqual(resultRequest('latest', pass), {
    path: '/steps/s2', method: 'PATCH', data: { result: 'passed', resultOn: '2025-11-06', correction: false },
  })
  assert.deepEqual(resultRequest('latest', { ...pass, stepId: null }), {
    path: '/applications/latest/steps', method: 'POST',
    data: { result: 'passed', resultOn: '2025-11-06', correction: false, stepName: '一次面接' },
  })
})

test('不採用で終了日を設定し、選考中・内定フィルターから外れるが選考記録は保持する', async t => {
  const { db, sqlite } = fixture(t)
  const saved = await saveApplicationResult(db, 'latest', 'rejected')
  assert.equal(saved.status, 'rejected')
  assert.equal(saved.ended_on, today())
  assert.equal(countByStatus(sqlite, 'in_progress'), 0)
  assert.equal(countByStatus(sqlite, 'offered'), 0)
  assert.equal(sqlite.prepare('SELECT room_code FROM companies WHERE id=?').get('c1').room_code, 'first_choice')
  assert.equal((await ownStep(db, 'me', 's2')).result, 'pending')
  assert.equal((await ownApplication(db, 'me', 'older')).status, 'in_progress')
})

test('既存選考の通過は結果と結果判明日を保存し、応募状態や面接メモを変更しない', async t => {
  const { db, sqlite } = fixture(t)
  const old = await ownStep(db, 'me', 's2')
  const request = resultRequest('latest', { kind: 'step', stepId: 's2', stepName: old.step_name, resultOn: '2025-11-06', correction: false })
  const fields = stepFields(request.data, old)
  await update(db, 'selection_steps', { ...fields, updated_at: now() }, 'id=?', old.id).run()
  const saved = await ownStep(db, 'me', 's2')
  assert.equal(saved.result, 'passed')
  assert.equal(saved.result_on, '2025-11-06')
  for (const key of ['step_name', 'performed_on', 'questions_text', 'answers_text', 'memo', 'application_id', 'sort_order']) {
    assert.equal(saved[key], old[key])
  }
  assert.equal((await ownStep(db, 'me', 's3')).result, 'pending')
  const app = await ownApplication(db, 'me', 'latest')
  assert.equal(app.status, 'in_progress')
  assert.equal(app.ended_on, null)
  assert.equal(countByStatus(sqlite, 'in_progress'), 1)
})

test('結果待ちの選考がない場合も選考名を指定して通過を新規登録できる', async t => {
  const { db, sqlite } = fixture(t)
  const app = await ownApplication(db, 'me', 'older')
  const request = resultRequest(app.id, { kind: 'step', stepId: null, stepName: '最終面接', resultOn: '2025-11-06', correction: false })
  const fields = stepFields(request.data)
  await insert(db, 'selection_steps', { id: 'new', application_id: app.id, sort_order: 1, ...fields, created_at: timestamp, updated_at: timestamp }).run()
  const saved = await ownStep(db, 'me', 'new')
  assert.equal(saved.step_name, '最終面接')
  assert.equal(saved.result, 'passed')
  assert.equal(saved.result_on, '2025-11-06')
  assert.equal((await ownApplication(db, 'me', 'older')).status, 'in_progress')
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM selection_steps WHERE application_id=?').get('older').count, 1)
  assert.throws(() => stepFields({ ...request.data, stepName: ' ' }), error => error.status === 400)
})

test('他ユーザーの選考ステップは所有者確認で拒否される', async t => {
  const { db } = fixture(t)
  await assert.rejects(ownStep(db, 'me', 'other-step'), error => error.status === 404)
})

test('結果待ちの選考のみを表示し、最新の結果待ちを初期値にできる', () => {
  const steps = [
    { id: 's1', result: 'passed', sortOrder: 1 },
    { id: 's2', result: 'pending', sortOrder: 2 },
    { id: 's3', result: 'pending', sortOrder: 3 },
    { id: 's4', result: 'failed', sortOrder: 4 },
  ]
  assert.deepEqual(pendingSteps(steps).map(step => step.id), ['s3', 's2'])
  assert.equal(selectPassTarget(steps, ''), 's3')
  assert.equal(selectPassTarget(steps, 's2'), 's2')
  assert.equal(selectPassTarget(steps, 's4'), 's3')
  assert.equal(selectPassTarget(steps, NEW_STEP), NEW_STEP)
  assert.equal(selectPassTarget([], ''), NEW_STEP)
  assert.equal(steps[0].id, 's1')
})

test('結果に応じた演出と保存メッセージを返し、訂正時は演出しない', () => {
  const application = { status: 'in_progress', applicationLabel: '本選考', appliedOn: '2025-11-01' }
  const savedApplication = { ...application, status: 'offered', endedOn: '2025-11-03' }
  const pass = { kind: 'step', stepId: 's2', stepName: '一次面接', resultOn: '2025-11-06', correction: false }
  const savedStep = { kind: 'step', step: { id: 's2', stepName: '一次面接', result: 'passed', resultOn: '2025-11-06' } }
  assert.equal(applicationEventMessage('in_progress', 'offered', false), '内定おめでとう！')
  assert.equal(applicationEventMessage('in_progress', 'rejected', false), '今日もおつかれさま。')
  assert.equal(applicationEventMessage('in_progress', 'offered', true), '')
  assert.equal(applicationEventMessage('rejected', 'offered', false), '')
  assert.equal(applicationEventMessage('offered', 'offered', false), '')
  assert.equal(resultEventMessage(application, pass, savedStep), '通過おめでとう！')
  assert.equal(resultEventMessage(application, { ...pass, correction: true }, savedStep), '')
  assert.equal(resultEventMessage({ ...application, status: 'rejected' }, pass, savedStep), '')
  assert.match(applicationSavedMessage(savedApplication), /本選考.*内定.*2025-11-03/)
  assert.match(applicationSavedMessage({ ...savedApplication, status: 'rejected' }), /本選考.*不採用.*2025-11-03/)
  assert.match(resultSavedMessage(application, savedStep), /本選考.*一次面接.*通過.*2025-11-06/)
})
