import { bad } from './errors'
import type { Row } from './database'

export function text(value: unknown, max: number, required = false): string | null {
  if (value === null || value === undefined || value === '') {
    if (required) bad('必須項目を入力してください')
    return null
  }

  if (typeof value !== 'string' || value.length > max || (!value.trim() && required)) {
    bad('文字数・形式を確認してください')
  }

  return value.trim() || null
}

export function choice(value: unknown, values: readonly string[], nullable = false): string | null {
  if (nullable && (value === null || value === undefined || value === '')) return null
  if (typeof value !== 'string' || !values.includes(value)) bad('選択値が不正です')
  return value
}

export function date(value: unknown, required = false): string | null {
  const input = text(value, 10, required)
  if (!input) return null

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)
    || !Number.isFinite(Date.parse(input))
    || new Date(input).toISOString().slice(0, 10) !== input) {
    bad('日付を確認してください')
  }

  return input
}

export function time(value: unknown): string | null {
  const input = text(value, 5)
  if (input && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input)) bad('時刻を確認してください')
  return input
}

export const camel = (key: string) => key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase())

// PATCHでは送信された項目だけ更新する。nullによるクリアも区別する。
export function read(body: Row, old: Row, key: string) {
  const field = camel(key)
  return Object.prototype.hasOwnProperty.call(body, field) ? body[field] : old[key]
}
