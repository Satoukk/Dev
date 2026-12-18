import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { offerChange, isNewOffer, offerSavedMessage, selectOfferTarget } from '../frontend/src/features/applications/offerRules.ts'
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
const { applicationFields } = await import('../backend/src/validators/application.ts')
const { ownApplication } = await import('../backend/src/repositories/ownership.ts')
const { update } = await import('../backend/src/lib/database.ts')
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
async function saveOffer(db, id, uid = 'me', correction = false) {
  const old = await ownApplication(db, uid, id)
  const fields = applicationFields(offerChange(correction), old)
  const result = await update(db, 'applications', { ...fields, updated_at: now() }, 'id=? AND updated_at=?', old.id, old.updated_at).run()
  assert.equal(result.meta.changes, 1)
  return summarizeApplication(await ownApplication(db, uid, id))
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
  const repeated = applicationFields(offerChange(false), await ownApplication(db, 'me', 'latest'))
  assert.equal(repeated.ended_on, '2025-11-03')
})

test('対象の選択を維持し、未指定・削除済みなら最新、応募なしなら未選択にする', () => {
  const latest = { id: 'latest' }
  const older = { id: 'older' }
  assert.equal(selectOfferTarget([latest, older], ''), latest)
  assert.equal(selectOfferTarget([latest, older], 'older'), older)
  assert.equal(selectOfferTarget([latest, older], 'deleted'), latest)
  assert.equal(selectOfferTarget([], ''), undefined)
})

test('新規内定のときだけ演出し、保存結果に応募名と終了日を含める', () => {
  assert.deepEqual(offerChange(false), { status: 'offered', correction: false })
  assert.deepEqual(offerChange(true), { status: 'offered', correction: true })
  assert.equal(isNewOffer('in_progress', 'offered', false), true)
  assert.equal(isNewOffer('in_progress', 'offered', true), false)
  assert.equal(isNewOffer('rejected', 'offered', false), false)
  assert.equal(isNewOffer('offered', 'offered', false), false)
  assert.equal(isNewOffer('in_progress', 'rejected', false), false)
  assert.match(offerSavedMessage({ applicationLabel: '本選考', appliedOn: '2025-11-01', endedOn: '2025-11-03' }), /本選考.*2025-11-01.*2025-11-03/)
})
