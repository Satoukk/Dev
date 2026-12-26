import { Hono } from 'hono'
import type { Env } from '../types'
import { body, ok } from '../lib/http'
import { all, insert, one, stamp, statement, update } from '../lib/database'
import type { Row } from '../lib/database'
import { bad } from '../lib/errors'
import { now } from '../lib/dates'
import { rooms, statuses } from '../lib/constants'
import { choice, text } from '../lib/validation'
import { ownCompany } from '../repositories/ownership'
import { companyListQueries, LATEST_APPLICATION_ORDER } from '../repositories/companyList'
import { companyConditions, saveCompanyConditions } from '../repositories/companyConditions'
import { conditionFields } from '../validators/companyConditions'
import { companyFields } from '../validators/company'
import { applicationFields } from '../validators/application'
import { summarizeApplication } from '../services/applicationRules'

const app = new Hono<Env>()

function latestApplication(db: D1Database, companyId: string) {
  return statement(db,
    'SELECT * FROM applications WHERE company_id=? ORDER BY ' + LATEST_APPLICATION_ORDER + ' LIMIT 1',
    companyId).first<Row>()
}

async function withLatestApplication(db: D1Database, company: Row) {
  const application = await latestApplication(db, company.id)
  return { ...company, latest_application: application ? summarizeApplication(application) : null }
}

app.get('/', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const page = Number(c.req.query('page') ?? 1)
  const limit = Number(c.req.query('limit') ?? 20)

  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000
    || !Number.isInteger(limit) || limit < 1 || limit > 100) bad('ページ指定が不正です')

  const search = text(c.req.query('search'), 200) ?? ''
  const roomQuery = c.req.query('room')
  const room = roomQuery === 'unassigned' ? roomQuery : choice(roomQuery, rooms, true)
  const status = choice(c.req.query('status'), [...statuses, 'not_applied'], true)

  const industry = text(c.req.query('industry'), 100)
  const jobType = text(c.req.query('jobType'), 100)
  const sort = choice(c.req.query('sort'), ['newest', 'oldest', 'name'], true)
  const queries = companyListQueries({ uid, search, room, status, page, limit, industry, jobType, sort })
  const count = await one(db, queries.countSql, ...queries.countArgs)
  const rows = await all(db, queries.listSql, ...queries.listArgs)
  const items = await Promise.all(rows.map(row => withLatestApplication(db, row)))

  return ok(c, { items, page, limit, total: count.total })
})

app.post('/', async c => {
  const db = c.env.devpath_db
  const input = await body(c)
  const company = { ...stamp(), user_id: c.get('uid'), ...companyFields(input) }
  const operations = [insert(db, 'companies', company)]

  if (input.initialApplication !== undefined && input.initialApplication !== null) {
    if (typeof input.initialApplication !== 'object' || Array.isArray(input.initialApplication)) {
      bad('初回応募を確認してください')
    }
    operations.push(insert(db, 'applications', {
      ...stamp(), company_id: company.id, ...applicationFields(input.initialApplication),
    }))
  }

  // 企業と初回応募は同時に保存する。
  await db.batch(operations)
  return ok(c, company, 201)
})

app.get('/:id', async c => {
  const db = c.env.devpath_db
  const company = await ownCompany(db, c.get('uid'), c.req.param('id'))
  return ok(c, await withLatestApplication(db, company))
})

app.patch('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const company = await ownCompany(db, uid, c.req.param('id'))

  await update(db, 'companies', {
    ...companyFields(await body(c), company), updated_at: now(),
  }, 'id=? AND user_id=?', company.id, uid).run()

  return ok(c, await ownCompany(db, uid, company.id))
})

app.delete('/:id', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const company = await ownCompany(db, uid, c.req.param('id'))
  await statement(db, 'DELETE FROM companies WHERE id=? AND user_id=?', company.id, uid).run()
  return c.body(null, 204)
})

app.get('/:id/conditions', async c => ok(c, await companyConditions(c.env.devpath_db, c.get('uid'), c.req.param('id'))))

app.patch('/:id/conditions', async c => {
  const db = c.env.devpath_db
  const uid = c.get('uid')
  const id = c.req.param('id')
  const old = await companyConditions(db, uid, id)
  await saveCompanyConditions(db, uid, id, { ...conditionFields(await body(c), old ?? {}), updated_at: now() })
  return ok(c, await companyConditions(db, uid, id))
})

app.get('/:id/applications', async c => {
  const db = c.env.devpath_db
  const company = await ownCompany(db, c.get('uid'), c.req.param('id'))
  const applications = await all(db,
    'SELECT * FROM applications WHERE company_id=? ORDER BY ' + LATEST_APPLICATION_ORDER,
    company.id)
  return ok(c, applications.map(summarizeApplication))
})

app.post('/:id/applications', async c => {
  const db = c.env.devpath_db
  const company = await ownCompany(db, c.get('uid'), c.req.param('id'))
  const application = { ...stamp(), company_id: company.id, ...applicationFields(await body(c)) }
  await insert(db, 'applications', application).run()
  return ok(c, summarizeApplication(application), 201)
})

export default app
