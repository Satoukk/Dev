import assert from 'node:assert/strict'
import test from 'node:test'
import { safePath } from '../frontend/src/features/auth/safePath.ts'
import { monthStart, moveMonth } from '../frontend/src/features/calendar/calendarDates.ts'
import { value, optional } from '../frontend/src/lib/formData.ts'
import { days } from '../backend/src/lib/dates.ts'

test('認証後の遷移先は従来どおり内部パスに限定する', () => {
  assert.equal(safePath('/companies?page=2'), '/companies?page=2')
  for (const input of ['https://example.com', '//example.com', '/\\example.com', '/login', '/signup?x=1', '/verify-email', '/reset-password', null]) {
    assert.equal(safePath(input), '/')
  }
})

test('月の移動は年末年始を含め正しく動く', () => {
  assert.equal(monthStart('2026-12-17'), '2026-12-01')
  assert.equal(moveMonth('2026-12-01', 1), '2027-01-01')
  assert.equal(moveMonth('2026-01-01', -1), '2025-12-01')
})

test('フォーム値の取り出しと任意項目の扱いを維持する', () => {
  const form = new FormData()
  form.set('name', '  DevPath  ')
  form.set('blank', ' ')
  assert.equal(value(form, 'name'), '  DevPath  ')
  assert.equal(optional(form, 'name'), 'DevPath')
  assert.equal(optional(form, 'blank'), null)
  assert.equal(value(form, 'missing'), '')
  assert.equal(optional(form, 'missing'), null)
})

test('応募経過日数は日付差を維持する', () => {
  assert.equal(days('2026-12-17', '2026-12-17'), 0)
  assert.equal(days('2026-12-31', '2027-01-02'), 2)
  assert.equal(days('2024-02-28', '2024-03-01'), 2)
})
