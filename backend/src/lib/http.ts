import type { Context } from 'hono'
import type { Env } from '../types'
import { bad } from './errors'
import { camel } from './validation'
import type { Row } from './database'

export { ApiError, bad, missing, conflict } from './errors'
export { now, today, days } from './dates'
export { rooms, characters, statuses, types, results, events } from './constants'
export { text, choice, date, time, read, camel } from './validation'
export { statement, one, all, insert, update, stamp } from './database'
export type { Row } from './database'

export function output(value: any): any {
  if (Array.isArray(value)) return value.map(output)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [camel(key), output(item)]))
  }
  return value
}

export const ok = (c: Context<Env>, data: unknown, status: 200 | 201 = 200) =>
  c.json({ data: output(data) }, status)

export async function body(c: Context<Env>): Promise<Row> {
  let input: unknown
  try {
    input = await c.req.json()
  } catch {
    bad('JSONを確認してください')
  }

  if (!input || typeof input !== 'object' || Array.isArray(input)) bad('JSONオブジェクトが必要です')
  return input as Row
}
