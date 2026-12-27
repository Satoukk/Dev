import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'

const backendRoot = new URL('../backend/src/', import.meta.url).href
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.startsWith(backendRoot) && /^\.\.?\//.test(specifier) && !/\.[cm]?[jt]s$/.test(specifier)) {
      return next(specifier + '.ts', context)
    }
    return next(specifier, context)
  },
})
const { enqueueBuddyFood, pendingBuddyFood, consumeBuddyFood, cancelPendingBuddyFood } =
  await import('../backend/src/repositories/buddyFood.ts')
const { updateSelectionStep, insertSelectionStep } = await import('../backend/src/services/stepWrites.ts')
const { rejectApplication } = await import('../backend/src/services/applicationRules.ts')
const { statement } = await import('../backend/src/lib/database.ts')
hook.deregister()

const timestamp = '2026-12-27T00:00:00Z'
function fixture(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())
  for (const migration of ['0001_initial.sql','0002_workflow.sql','0003_company_conditions.sql','0004_reflections.sql']) {
    sqlite.exec(readFileSync(new URL('../backend/migrations/' + migration, import.meta.url), 'utf8'))
  }
  for (const uid of ['me','other','disabled']) {
    sqlite.prepare('INSERT INTO users(id,created_at,updated_at) VALUES(?,?,?)').run(uid,timestamp,timestamp)
    sqlite.prepare('INSERT INTO user_settings(user_id,events_enabled,created_at,updated_at) VALUES(?,?,?,?)')
      .run(uid,uid==='disabled'?0:1,timestamp,timestamp)
    sqlite.prepare('INSERT INTO companies(id,user_id,name,character_id,created_at,updated_at) VALUES(?,?,?,?,?,?)')
      .run('c-'+uid,uid,'企業 '+uid,'rabbit',timestamp,timestamp)
  }
  for (const [id, uid, status] of [
    ['a','me','in_progress'],['new','me','in_progress'],['old','me','rejected'],['fix','me','in_progress'],
    ['other','other','in_progress'],['disabled','disabled','in_progress'],['conflict','me','in_progress'],
  ]) {
    sqlite.prepare('INSERT INTO applications(id,company_id,application_label,application_type,applied_on,status,ended_on,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(id,'c-'+uid,'本選考','main','2025-11-01',status,status==='rejected'?'2025-11-03':null,timestamp,timestamp)
  }
  sqlite.prepare('INSERT INTO selection_steps(id,application_id,step_name,sort_order,result,performed_on,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)')
    .run('s','a','面接',1,'pending','2025-11-02',timestamp,timestamp)
  sqlite.exec(readFileSync(new URL('../backend/migrations/0005_buddy_food.sql', import.meta.url), 'utf8'))
  const db = {
    prepare(sql) {
      return { bind(...args) {
        const stmt = sqlite.prepare(sql)
        return {
          run: () => ({meta:{changes:stmt.run(...args).changes}}),
          all: async () => ({results:stmt.all(...args)}),
          first: async () => stmt.get(...args) ?? null,
        }
      } }
    },
    batch(operations) {
      sqlite.exec('BEGIN')
      try {
        const result = operations.map(op=>op.run())
        sqlite.exec('COMMIT')
        return result
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  }
  const app = id => sqlite.prepare('SELECT * FROM applications WHERE id=?').get(id)
  const result = id => sqlite.prepare('SELECT * FROM selection_steps WHERE id=?').get(id)
  const reject = (id,uid) => db.batch([
    statement(db,"UPDATE applications SET status='rejected',ended_on=? WHERE id=? AND status='in_progress'",'2026-12-27',id),
    enqueueBuddyFood(db,uid,id),
  ])
  return {sqlite,db,app,result,reject}
}

test('既存の不採用は再演出せず、選考の不合格とイベントを同一バッチで登録する', async t => {
  const {sqlite,db,app,result} = fixture(t)
  assert.deepEqual(await pendingBuddyFood(db,'me'),[])
  const written = db.batch([
    updateSelectionStep(db,app('a'),result('s'),{result:'failed',result_on:'2026-12-27'}),
    rejectApplication(db,app('a'),{}),
    enqueueBuddyFood(db,'me','a'),
  ])
  assert.deepEqual(written.map(x=>x.meta.changes),[1,1,1])
  assert.equal(app('a').status,'rejected')
  assert.equal(result('s').result,'failed')
  const [food] = await pendingBuddyFood(db,'me')
  assert.equal(food.application_id,'a')
  assert.equal(food.company_name,'企業 me')
  assert.equal(food.character_id,'rabbit')
  assert.equal((await consumeBuddyFood(db,'other','a')).meta.changes,0)
  assert.deepEqual(await pendingBuddyFood(db,'other'),[])
  assert.equal((await consumeBuddyFood(db,'me','a')).meta.changes,1)
  assert.equal((await consumeBuddyFood(db,'me','a')).meta.changes,0)
  assert.deepEqual(await pendingBuddyFood(db,'me'),[])
  assert.equal(app('a').status,'rejected')
  assert.equal(result('s').result,'failed')
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM companies WHERE id=?').get('c-me').count,1)
  assert.ok(sqlite.prepare('SELECT consumed_at FROM buddy_food_events WHERE application_id=?').get('a').consumed_at)
})

test('新規選考の不合格・応募不採用、設定と訂正、競合を安全に扱う',async t=>{
  const {sqlite,db,app,reject}=fixture(t)
  const newStep={id:'new-step',step_name:'面接',result:'failed',performed_on:null,result_on:'2026-12-27',
    questions_text:null,answers_text:null,memo:null,created_at:timestamp,updated_at:timestamp}
  assert.deepEqual(db.batch([insertSelectionStep(db,app('new'),newStep),rejectApplication(db,app('new'),{}),
    enqueueBuddyFood(db,'me','new')]).map(x=>x.meta.changes),[1,1,1])
  assert.deepEqual(reject('fix','me').map(x=>x.meta.changes),[1,1])
  assert.deepEqual(reject('fix','me').map(x=>x.meta.changes),[0,0])
  assert.deepEqual(reject('other','other').map(x=>x.meta.changes),[1,1])
  assert.deepEqual(reject('disabled','disabled').map(x=>x.meta.changes),[1,0])
  assert.deepEqual((await pendingBuddyFood(db,'me')).map(x=>x.application_id).sort(),['fix','new'])
  assert.deepEqual((await pendingBuddyFood(db,'other')).map(x=>x.application_id),['other'])
  assert.deepEqual(await pendingBuddyFood(db,'disabled'),[])
  sqlite.prepare("UPDATE user_settings SET events_enabled=0 WHERE user_id='me'").run()
  assert.deepEqual(await pendingBuddyFood(db,'me'),[])
  assert.equal((await consumeBuddyFood(db,'me','new')).meta.changes,0)
  sqlite.prepare("UPDATE user_settings SET events_enabled=1 WHERE user_id='me'").run()
  db.batch([statement(db,"UPDATE applications SET status='in_progress',ended_on=NULL WHERE id='fix'"),
    cancelPendingBuddyFood(db,'me','fix')])
  assert.deepEqual((await pendingBuddyFood(db,'me')).map(x=>x.application_id),['new'])
  // 既に別の操作で更新されたが、古い画面が失敗イベントを追加しようとしても作らない。
  sqlite.prepare("UPDATE applications SET status='rejected',ended_on='2026-12-27' WHERE id='conflict'").run()
  assert.deepEqual(reject('conflict','me').map(x=>x.meta.changes),[0,0])
  assert.deepEqual((await pendingBuddyFood(db,'me')).map(x=>x.application_id),['new'])
  sqlite.prepare("DELETE FROM users WHERE id='me'").run()
  assert.deepEqual(sqlite.prepare('SELECT application_id FROM buddy_food_events').all().map(x=>x.application_id),['other'])
  assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(),[])
})
