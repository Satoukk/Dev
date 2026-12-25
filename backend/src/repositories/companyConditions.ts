import { statement } from '../lib/database'
import type { Row } from '../lib/database'
import { ownCompany } from './ownership'

export async function companyConditions(db: D1Database, uid: string, companyId: string) {
  await ownCompany(db, uid, companyId)
  return await statement(db, 'SELECT * FROM company_conditions WHERE company_id=?', companyId).first<Row>() ?? null
}
export function saveCompanyConditions(db: D1Database, uid: string, companyId: string, fields: Row) {
  // 列名はサーバー側バリデータの固定キーのみ。
  const columns = Object.keys(fields)
  return statement(db, `INSERT INTO company_conditions(company_id,${columns.join(',')})
    SELECT id,${columns.map(() => '?').join(',')} FROM companies WHERE id=? AND user_id=?
    ON CONFLICT(company_id) DO UPDATE SET ${columns.map(column => column + '=excluded.' + column).join(',')}`,
    ...Object.values(fields), companyId, uid).run()
}
