import { bad } from '../lib/errors'
import { choice, date, read, text } from '../lib/validation'
import type { Row } from '../lib/database'
import { today } from '../lib/dates'

function integer(value: unknown, maximum: number) {
  if (value === null || value === undefined) return null
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > maximum) bad('数値の範囲を確認してください')
  return value
}
export function conditionFields(input: Row, old: Row = {}) {
  const get = (key: string) => read(input, old, key)
  const source = text(get('source_url'), 2048)
  if (source) {
    try { if (!['http:', 'https:'].includes(new URL(source).protocol)) bad('情報元URLを確認してください') }
    catch { bad('情報元URLを確認してください') }
  }
  const checked = date(get('checked_on'))
  if (checked && checked > today()) bad('確認日は今日以前にしてください')
  return {
    base_monthly_pay: integer(get('base_monthly_pay'), 100000000),
    fixed_overtime_pay: integer(get('fixed_overtime_pay'), 100000000),
    fixed_overtime_minutes: integer(get('fixed_overtime_minutes'), 10080),
    annual_holidays: integer(get('annual_holidays'), 366),
    location: text(get('location'), 300),
    bonus: text(get('bonus'), 500),
    housing_support: text(get('housing_support'), 500),
    vocational_eligible: choice(get('vocational_eligible'), ['yes','no'], true),
    client_site: choice(get('client_site'), ['yes','no'], true),
    source_url: source,
    checked_on: checked,
  }
}
