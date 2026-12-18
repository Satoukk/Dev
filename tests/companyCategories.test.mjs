import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { CATEGORY_MAX_LENGTH, OTHER_CATEGORY, companyCategories, initialCategory, readCompanyCategory } from '../frontend/src/features/companies/companyCategories.ts'

// 既存のWorkers用拡張子省略importをNodeテストでも解決する。
const backendRoot = new URL('../backend/src/', import.meta.url).href
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.startsWith(backendRoot) && /^\.\.?\//.test(specifier) && !/\.[cm]?[jt]s$/.test(specifier)) {
      return nextResolve(specifier + '.ts', context)
    }
    return nextResolve(specifier, context)
  },
})
const { companyFields } = await import('../backend/src/validators/company.ts')
hook.deregister()

function formFor(industry, jobType) {
  const form = new FormData()
  for (const [name, selected] of Object.entries({ industry, jobType })) {
    form.set(name, selected.choice)
    if (selected.choice === OTHER_CATEGORY) form.set(name + 'Other', selected.custom)
  }
  return form
}

function categoryPayload(form) {
  return {
    industry: readCompanyCategory(form, 'industry'),
    jobType: readCompanyCategory(form, 'jobType'),
  }
}

test('業界と職種の候補は重複せず、既存APIの文字数制限内', () => {
  for (const { options } of Object.values(companyCategories)) {
    assert.equal(new Set(options).size, options.length)
    for (const option of options) {
      assert.ok(option && option !== OTHER_CATEGORY && option !== 'その他' && option.length <= CATEGORY_MAX_LENGTH)
    }
  }
  assert.ok(companyCategories.industry.options.includes('SIer'))
  assert.ok(companyCategories.jobType.options.includes('バックエンドエンジニア'))
})

test('新規登録では未選択、選択した業界・職種はラベルの文字列として送信する', () => {
  assert.deepEqual(initialCategory('industry'), { choice: '', custom: '' })
  assert.deepEqual(initialCategory('jobType', null), { choice: '', custom: '' })
  const form = formFor(initialCategory('industry', 'SIer'), initialCategory('jobType', 'バックエンドエンジニア'))
  assert.deepEqual(categoryPayload(form), { industry: 'SIer', jobType: 'バックエンドエンジニア' })
  const fields = companyFields({ name: '会社A', characterId: 'chick', ...categoryPayload(form) })
  assert.equal(fields.industry, 'SIer')
  assert.equal(fields.job_type, 'バックエンドエンジニア')
})

test('既存の候補外データはその他欄に表示され、変えずに保存できる', () => {
  const currentIndustry = '地域産業向け受託開発'
  const currentJob = '基幹系アプリ開発'
  const industry = initialCategory('industry', currentIndustry)
  const jobType = initialCategory('jobType', currentJob)
  assert.deepEqual(industry, { choice: OTHER_CATEGORY, custom: currentIndustry })
  assert.deepEqual(jobType, { choice: OTHER_CATEGORY, custom: currentJob })
  assert.deepEqual(categoryPayload(formFor(industry, jobType)), { industry: currentIndustry, jobType: currentJob })

  // 「その他」そのものや内部識別子が以前の自由入力値だった場合も文字列として保持する。
  for (const value of ['その他', OTHER_CATEGORY]) {
    const form = formFor(initialCategory('industry', value), initialCategory('jobType', value))
    assert.deepEqual(categoryPayload(form), { industry: value, jobType: value })
  }
})

test('その他の場合は入力した文字列を保存し、未入力・空白のみ・長すぎる入力は拒否する', () => {
  const form = formFor({ choice: OTHER_CATEGORY, custom: '  地域IT支援  ' }, { choice: OTHER_CATEGORY, custom: '独自の職種' })
  assert.equal(readCompanyCategory(form, 'industry'), '地域IT支援')
  assert.equal(readCompanyCategory(form, 'jobType'), '独自の職種')
  for (const invalid of ['', '   ', 'あ'.repeat(101)]) {
    form.set('industryOther', invalid)
    assert.throws(() => readCompanyCategory(form, 'industry'))
  }
  form.delete('industryOther')
  assert.throws(() => readCompanyCategory(form, 'industry'))
  form.set('industryOther', 'あ'.repeat(100))
  assert.equal(readCompanyCategory(form, 'industry').length, 100)
  assert.equal(companyFields({ name: '会社A', characterId: 'chick', ...categoryPayload(form) }).industry.length, 100)
  assert.throws(() => companyFields({ name: '会社A', characterId: 'chick', industry: 'あ'.repeat(101) }), error => error.status === 400)
})

test('未選択や通常の候補を選び直した場合は残っているその他の文字列を保存しない', () => {
  const form = formFor({ choice: OTHER_CATEGORY, custom: '自由入力の業界' }, { choice: OTHER_CATEGORY, custom: '自由入力の職種' })
  form.set('industry', 'IT・ソフトウェア')
  form.set('jobType', '')
  assert.deepEqual(categoryPayload(form), { industry: 'IT・ソフトウェア', jobType: null })
  form.set('industry', '')
  assert.deepEqual(categoryPayload(form), { industry: null, jobType: null })
  assert.equal(readCompanyCategory(new FormData(), 'industry'), null)
  form.set('industry', '存在しない候補')
  assert.throws(() => readCompanyCategory(form, 'industry'))
})

test('現行DDLで登録・編集・再読み込み・任意項目クリアまで文字列とnullを保持できる', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(readFileSync(new URL('../backend/migrations/0001_initial.sql', import.meta.url), 'utf8'))
  const timestamp = '2026-01-01T00:00:00Z'
  db.prepare('INSERT INTO users (id,created_at,updated_at) VALUES (?,?,?)').run('me', timestamp, timestamp)
  const form = formFor(initialCategory('industry', 'SIer'), initialCategory('jobType', '自社独自のアプリ開発職'))
  const fields = companyFields({ name: '会社A', characterId: 'chick', roomCode: 'first_choice', memo: '既存メモ', ...categoryPayload(form) })
  db.prepare('INSERT INTO companies (id,user_id,name,character_id,room_code,industry,job_type,memo,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run('c1', 'me', fields.name, fields.character_id, fields.room_code, fields.industry, fields.job_type, fields.memo, timestamp, timestamp)
  const read = () => db.prepare('SELECT * FROM companies WHERE id=?').get('c1')
  const first = read()
  assert.equal(first.industry, 'SIer')
  assert.equal(first.job_type, '自社独自のアプリ開発職')
  const editing = formFor(initialCategory('industry', first.industry), initialCategory('jobType', first.job_type))
  editing.set('industry', OTHER_CATEGORY)
  editing.set('industryOther', '地域独自の業界')
  const updated = companyFields(categoryPayload(editing), first)
  db.prepare('UPDATE companies SET industry=?,job_type=? WHERE id=?').run(updated.industry, updated.job_type, 'c1')
  assert.equal(read().industry, '地域独自の業界')
  assert.equal(read().job_type, '自社独自のアプリ開発職')
  assert.equal(read().memo, '既存メモ')
  assert.equal(read().room_code, 'first_choice')
  editing.set('industry', '')
  editing.set('jobType', '')
  const cleared = companyFields(categoryPayload(editing), read())
  db.prepare('UPDATE companies SET industry=?,job_type=? WHERE id=?').run(cleared.industry, cleared.job_type, 'c1')
  assert.equal(read().industry, null)
  assert.equal(read().job_type, null)
})
