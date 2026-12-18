import { now } from './dates'
import { missing } from './errors'

// D1の既存の動的な行データ型。個別のドメイン型への移行は別途行う。
export type Row = Record<string, any>

export function statement(db: D1Database, sql: string, ...args: unknown[]) {
  return db.prepare(sql).bind(...args)
}

export async function one(db: D1Database, sql: string, ...args: unknown[]): Promise<Row> {
  const row = await statement(db, sql, ...args).first<Row>()
  if (!row) missing()
  return row
}

export async function all(db: D1Database, sql: string, ...args: unknown[]): Promise<Row[]> {
  return (await statement(db, sql, ...args).all<Row>()).results
}

export function insert(db: D1Database, table: string, row: Row) {
  const keys = Object.keys(row)
  const placeholders = keys.map(() => '?').join(',')
  return statement(db, 'INSERT INTO ' + table + ' (' + keys.join(',') + ') VALUES (' + placeholders + ')', ...Object.values(row))
}

export function update(db: D1Database, table: string, row: Row, where: string, ...args: unknown[]) {
  const columns = Object.keys(row).map(key => key + '=?').join(',')
  return statement(db, 'UPDATE ' + table + ' SET ' + columns + ' WHERE ' + where, ...Object.values(row), ...args)
}

export const stamp = () => ({ id: crypto.randomUUID(), created_at: now(), updated_at: now() })
