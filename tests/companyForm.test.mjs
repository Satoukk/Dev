import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { initialCategory, OTHER_CATEGORY } from '../frontend/src/features/companies/companyCategories.ts'
import { characters, rooms } from '../frontend/src/lib/constants.ts'

const roots = ['../frontend/src/', '../backend/src/'].map(path => new URL(path, import.meta.url).href)
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (roots.some(root => context.parentURL?.startsWith(root)) && /^\.\.?\//.test(specifier) && !/\.[cm]?[jt]s$/.test(specifier)) {
      return nextResolve(specifier + '.ts', context)
    }
    return nextResolve(specifier, context)
  },
})
const { companyFormData } = await import('../frontend/src/features/companies/companyFormData.ts')
const { companyFields } = await import('../backend/src/validators/company.ts')
hook.deregister()

function filledForm() {
  const form = new FormData()
  for (const [key, value] of Object.entries({
    name: 'DevPath株式会社',
    characterId: 'rabbit',
    roomCode: 'second_choice',
    websiteUrl: 'https://example.com',
    memo: '既存のメモ\n次回の質問',
  })) form.set(key, value)

  for (const [key, existing] of Object.entries({ industry: 'SIer', jobType: '独自の開発職' })) {
    const { choice, custom } = initialCategory(key, existing)
    form.set(key, choice)
    if (choice === OTHER_CATEGORY) form.set(key + 'Other', custom)
  }
  return form
}

test('編集時に企業の既存情報とその他の職種を維持する', () => {
  const fields = companyFields(companyFormData(filledForm(), false))
  assert.deepEqual(fields, {
    name: 'DevPath株式会社',
    character_id: 'rabbit',
    room_code: 'second_choice',
    website_url: 'https://example.com',
    industry: 'SIer',
    job_type: '独自の開発職',
    memo: '既存のメモ\n次回の質問',
  })
})

test('すべてのキャラクター・おへやの選択値を既存APIで保存できる', () => {
  const form = filledForm()
  for (const character of Object.keys(characters)) {
    for (const room of ['', ...Object.keys(rooms)]) {
      form.set('characterId', character)
      form.set('roomCode', room)
      const fields = companyFields(companyFormData(form, false))
      assert.equal(fields.character_id, character)
      assert.equal(fields.room_code, room || null)
    }
  }
})

test('任意項目は空欄に戻して解除できる', () => {
  const form = filledForm()
  for (const key of ['roomCode', 'websiteUrl', 'industry', 'jobType', 'memo']) form.set(key, '')
  const fields = companyFields(companyFormData(form, false))
  for (const key of ['room_code', 'website_url', 'industry', 'job_type', 'memo']) assert.equal(fields[key], null)
})

test('新規登録の応募情報は入力した場合だけ送信し、企業編集では送信しない', () => {
  const form = filledForm()
  assert.equal('initialApplication' in companyFormData(form, true), false)
  form.set('appliedOn', '2026-12-01')
  form.set('applicationLabel', '本選考')
  form.set('applicationType', 'main')
  assert.deepEqual(companyFormData(form, true).initialApplication, {
    applicationLabel: '本選考', applicationType: 'main', appliedOn: '2026-12-01',
  })
  assert.equal('initialApplication' in companyFormData(form, false), false)
})
