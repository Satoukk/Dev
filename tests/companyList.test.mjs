import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { companyListQueries, LATEST_APPLICATION_ORDER } from '../backend/src/repositories/companyList.ts'
import { changeCompanyListFilter, getCompanyListParams } from '../frontend/src/features/companies/companyListParams.ts'

const migration = readFileSync(new URL('../backend/migrations/0001_initial.sql', import.meta.url), 'utf8')
const timestamp = '2026-12-01T00:00:00Z'

function createFixture(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(migration)
  const addUser = db.prepare('INSERT INTO users (id,created_at,updated_at) VALUES (?,?,?)')
  for (const id of ['me', 'other']) addUser.run(id, timestamp, timestamp)

  const addCompany = db.prepare(
    'INSERT INTO companies (id,user_id,name,character_id,room_code,created_at,updated_at) VALUES (?,?,?,?,?,?,?)',
  )
  for (const [id, uid, name, room, created] of [
    ['c1', 'me', 'Tech One', 'first_choice', '2026-12-01'],
    ['c2', 'me', 'Tech Two', 'first_choice', '2026-12-02'],
    ['c3', 'me', 'Tech Three', null, '2026-12-03'],
    ['c4', 'me', 'Design', 'interested', '2026-12-04'],
    ['c5', 'me', 'No Application', 'first_choice', '2026-12-05'],
    ['c6', 'me', 'Tech Four', 'applied', '2026-12-06'],
    ['c7', 'other', 'Tech Other', 'first_choice', '2026-12-07'],
    ['c8', 'me', 'Tech Five', null, '2026-12-08'],
  ]) addCompany.run(id, uid, name, 'chick', room, created, created)

  const addApplication = db.prepare(
    'INSERT INTO applications (id,company_id,application_label,application_type,applied_on,status,ended_on,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
  )
  for (const [id, company, applied, status, created] of [
    ['a1', 'c1', '2026-11-01', 'in_progress', '2026-12-10'],
    ['a2', 'c1', '2026-12-01', 'offered', '2026-12-01'],
    ['a3', 'c2', '2026-12-02', 'in_progress', '2026-12-02'],
    ['a4', 'c3', '2026-12-03', 'offered', '2026-12-03'],
    ['a5', 'c4', '2026-12-04', 'rejected', '2026-12-04'],
    ['a6', 'c6', '2026-12-05', 'offered', '2026-12-05'],
    ['a7', 'c6', '2026-12-05', 'in_progress', '2026-12-06'],
    ['a8', 'c7', '2026-12-07', 'offered', '2026-12-07'],
    ['a9', 'c8', '2026-12-08', 'in_progress', '2026-12-08'],
    ['b9', 'c8', '2026-12-08', 'offered', '2026-12-08'],
  ]) {
    addApplication.run(id, company, '本選考', 'main', applied, status,
      status === 'in_progress' ? null : applied, created, created)
  }
  return db
}

function companies(db, options = {}) {
  const { countSql, countArgs, listSql, listArgs } = companyListQueries({
    uid: 'me', search: '', room: null, status: null, page: 1, limit: 20, ...options,
  })
  return {
    total: db.prepare(countSql).get(...countArgs).total,
    ids: db.prepare(listSql).all(...listArgs).map(row => row.id),
  }
}

test('選考中・内定は最新応募だけで判定し、他ユーザーや応募前の企業を含めない', t => {
  const db = createFixture(t)
  assert.deepEqual(companies(db, { status: 'in_progress' }), { total: 2, ids: ['c6', 'c2'] })
  assert.deepEqual(companies(db, { status: 'offered' }), { total: 3, ids: ['c8', 'c3', 'c1'] })
  assert.deepEqual(companies(db), { total: 7, ids: ['c8', 'c6', 'c5', 'c4', 'c3', 'c2', 'c1'] })
  // 同一応募日では作成日時、同一作成日時ではIDの順で表示側とも一致する。
  const latest = db.prepare('SELECT status FROM applications WHERE company_id=? ORDER BY ' + LATEST_APPLICATION_ORDER + ' LIMIT 1')
  assert.equal(latest.get('c1').status, 'offered')
  assert.equal(latest.get('c6').status, 'in_progress')
  assert.equal(latest.get('c8').status, 'offered')
})

test('企業名・おへや・応募状態をAND条件で絞り込む', t => {
  const db = createFixture(t)
  assert.deepEqual(companies(db, { search: 'tech', room: 'first_choice', status: 'offered' }), {
    total: 1, ids: ['c1'],
  })
  assert.deepEqual(companies(db, { search: 'three', room: 'unassigned', status: 'offered' }), {
    total: 1, ids: ['c3'],
  })
  assert.deepEqual(companies(db, { room: 'applied', status: 'offered' }), { total: 0, ids: [] })
})

test('絞り込んでからページ分割し、全件数を返す', t => {
  const db = createFixture(t)
  assert.deepEqual(companies(db, { status: 'offered', limit: 2 }), { total: 3, ids: ['c8', 'c3'] })
  assert.deepEqual(companies(db, { status: 'offered', page: 2, limit: 2 }), { total: 3, ids: ['c1'] })
})

test('最新応募を選考中から内定に更新すると次回の検索結果が変わる', t => {
  const db = createFixture(t)
  db.prepare('UPDATE applications SET status=?, ended_on=? WHERE id=?').run('offered', '2026-12-12', 'a3')
  assert.deepEqual(companies(db, { status: 'in_progress' }), { total: 1, ids: ['c6'] })
  assert.deepEqual(companies(db, { status: 'offered' }), { total: 4, ids: ['c8', 'c3', 'c2', 'c1'] })
})

test('URLの検索条件を維持して応募状態を変更し、ページ番号をリセットする', () => {
  const params = new URLSearchParams('search=Tech&room=first_choice&page=3')
  const selected = changeCompanyListFilter(params, 'status', 'offered')
  const result = getCompanyListParams(selected)
  assert.equal(result.search, 'Tech')
  assert.equal(result.room, 'first_choice')
  assert.equal(result.status, 'offered')
  assert.equal(result.page, 1)
  assert.equal(result.query.toString(), 'search=Tech&room=first_choice&status=offered&page=1&limit=20')
  assert.equal(params.get('page'), '3')
  const nextPage = changeCompanyListFilter(selected, 'page', '2')
  assert.equal(getCompanyListParams(nextPage).status, 'offered')
  assert.equal(getCompanyListParams(nextPage).page, 2)
  const cleared = changeCompanyListFilter(nextPage, 'status', '')
  assert.equal(getCompanyListParams(cleared).status, '')
  assert.equal(cleared.get('room'), 'first_choice')
  assert.equal(getCompanyListParams(cleared).page, 1)
  for (const key of ['search', 'room']) {
    const changed = changeCompanyListFilter(nextPage, key, 'new')
    assert.equal(getCompanyListParams(changed).page, 1)
    assert.equal(getCompanyListParams(changed).status, 'offered')
  }
})
