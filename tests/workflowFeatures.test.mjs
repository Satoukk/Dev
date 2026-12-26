import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { companyListQueries } from '../backend/src/repositories/companyList.ts'
import { createCsv } from '../frontend/src/features/insights/csvExport.ts'
import { buddyMessageSet } from '../frontend/src/features/home/buddyMessages.ts'
import { googleCalendarUrl } from '../frontend/src/features/calendar/calendarExport.ts'
const root = new URL('../backend/src/', import.meta.url).href
const hook = registerHooks({resolve(specifier,context,next) {
  return next(context.parentURL?.startsWith(root) && /^\.\.?\//.test(specifier) && !/\.[cm]?[jt]s$/.test(specifier) ? specifier+'.ts' : specifier,context)
}})
const { loadBuddyContext } = await import('../backend/src/services/buddy.ts')
const { recordInterview } = await import('../backend/src/services/scheduleSelection.ts')
const { pendingResultsSql } = await import('../backend/src/repositories/pendingResults.ts')
const { taskFields } = await import('../backend/src/validators/task.ts')
const { listTasks, insertTask, updateTask, ownTask, deadlineTasks } = await import('../backend/src/repositories/tasks.ts')
const { deadlineSchedules } = await import('../backend/src/repositories/schedules.ts')
const { conditionFields } = await import('../backend/src/validators/companyConditions.ts')
const { companyConditions, saveCompanyConditions } = await import('../backend/src/repositories/companyConditions.ts')
const { interviewRecords, analyticsRecords, exportRecords } = await import('../backend/src/repositories/records.ts')
const { saveReflection, listReflections } = await import('../backend/src/repositories/reflections.ts')
hook.deregister()
const time = '2025-11-01T00:00:00Z'
function fixture(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(()=>sqlite.close())
  for(const name of ['0001_initial.sql','0002_workflow.sql','0003_company_conditions.sql','0004_reflections.sql']) {
    sqlite.exec(readFileSync(new URL('../backend/migrations/'+name,import.meta.url),'utf8'))
  }
  for(const uid of ['me','other']) {
    sqlite.prepare('INSERT INTO users(id,created_at,updated_at) VALUES(?,?,?)').run(uid,time,time)
    sqlite.prepare('INSERT INTO user_settings(user_id,created_at,updated_at) VALUES(?,?,?)').run(uid,time,time)
  }
  for(const [id,uid,name] of [['c1','me','A社'],['c2','other','B社'],['c3','me','C社']]) {
    sqlite.prepare('INSERT INTO companies(id,user_id,name,character_id,industry,job_type,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)').run(id,uid,name,'cat','IT','開発',time,time)
  }
  for(const [id,company,status] of [['a1','c1','in_progress'],['a2','c2','in_progress']]) {
    sqlite.prepare('INSERT INTO applications(id,company_id,application_label,application_type,applied_on,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)').run(id,company,'本選考','main','2025-11-01',status,time,time)
  }
  for(const [id,uid,company,app,date,type] of [
    ['s1','me','c1','a1','2025-11-02','interview'],['s2','me','c1','a1','2200-01-01','interview'],
    ['s3','other','c2','a2','2025-11-02','interview'],['s4','me','c1','a1','2025-11-02','es_deadline'],
  ]) sqlite.prepare('INSERT INTO schedules(id,user_id,company_id,application_id,title,event_type,scheduled_on,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(id,uid,company,app,id,type,date,time,time)
  const db = {prepare(sql) { return {bind(...args) {
    const q=sqlite.prepare(sql)
    return {first:async()=>q.get(...args)??null, all:async()=>({results:q.all(...args)}),run:async()=>({meta:{changes:q.run(...args).changes}})}
  }}}}
  return {sqlite,db}
}
test('面接予定は本人の確認後に一度だけ選考を作成し、予定削除後も履歴を保持する', async t=>{
  const {sqlite,db}=fixture(t)
  assert.equal(sqlite.prepare(pendingResultsSql).all('me','2026-12-25').length,0)
  await assert.rejects(recordInterview(db,'me','s1',{confirmed:false,stepName:'一次面接'}),/確認/)
  await assert.rejects(recordInterview(db,'me','s2',{confirmed:true,stepName:'一次面接'}),/実施済み/)
  await assert.rejects(recordInterview(db,'me','s3',{confirmed:true,stepName:'一次面接'}),/見つかりません/)
  const first=await recordInterview(db,'me','s1',{confirmed:true,stepName:'一次面接'})
  const repeated=await recordInterview(db,'me','s1',{confirmed:true,stepName:'再登録'})
  assert.equal(first.id,repeated.id)
  assert.equal(first.performed_on,'2025-11-02')
  assert.equal(sqlite.prepare(pendingResultsSql).all('me','2026-12-25').length,1)
  sqlite.prepare('DELETE FROM schedules WHERE id=?').run('s1')
  assert.equal(sqlite.prepare('SELECT schedule_id FROM selection_steps WHERE id=?').get(first.id).schedule_id,null)
})
test('既存選考を同じ応募・実施日の面接予定と連携し、質問・結果を保持する',async t=>{
  const {sqlite,db}=fixture(t)
  sqlite.prepare('INSERT INTO selection_steps(id,application_id,step_name,sort_order,result,performed_on,questions_text,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run('step','a1','一次',1,'passed','2025-11-02','質問',time,time)
  const result=await recordInterview(db,'me','s1',{confirmed:true,stepId:'step'})
  assert.equal(result.schedule_id,'s1');assert.equal(result.result,'passed');assert.equal(result.questions_text,'質問')
  assert.throws(()=>sqlite.prepare('UPDATE schedules SET application_id=? WHERE id=?').run('a2','s1'))
})
test('タスクは所有者・締切・完了状態を維持し、退会時に削除する', async t=>{
  const {sqlite,db}=fixture(t)
  await assert.rejects(taskFields(db,'me',{title:'不正',companyId:'c2'}),/見つかりません/)
  const fields=await taskFields(db,'me',{title:'ES',applicationId:'a1',dueOn:'2025-11-02'})
  assert.equal(fields.company_id,'c1')
  await insertTask(db,{id:'t1',user_id:'me',...fields,created_at:time,updated_at:time})
  assert.equal((await listTasks(db,'other')).length,0)
  assert.equal((await deadlineTasks(db,'me','2025-11-03')).length,1)
  const old=await ownTask(db,'me','t1')
  await updateTask(db,'me','t1',await taskFields(db,'me',{completed:true},old))
  assert.equal((await deadlineTasks(db,'me','2025-11-03')).length,0)
  const done=await ownTask(db,'me','t1')
  await updateTask(db,'me','t1',await taskFields(db,'me',{completed:false},done))
  assert.equal((await deadlineTasks(db,'me','2025-11-03')).length,1)
  sqlite.prepare('DELETE FROM users WHERE id=?').run('me')
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM tasks').get().n,0)
})
test('期限の通知は完了・他ユーザー・未来の面接を除外する',async t=>{
  const {sqlite,db}=fixture(t)
  assert.deepEqual((await deadlineSchedules(db,'me','2025-11-02','2025-11-03','2025-11-05')).map(x=>x.id),['s1','s4'])
  sqlite.prepare('UPDATE schedules SET completed_at=? WHERE id=?').run(time,'s4')
  assert.deepEqual((await deadlineSchedules(db,'me','2025-11-02','2025-11-03','2025-11-05')).map(x=>x.id),['s1'])
})
test('採用条件は未確認と0を区別し、本人だけ取得・更新できる',async t=>{
  const {db}=fixture(t)
  assert.equal(await companyConditions(db,'me','c1'),null)
  assert.throws(()=>conditionFields({annualHolidays:367}),/範囲/)
  const values=conditionFields({baseMonthlyPay:270000,fixedOvertimePay:0,sourceUrl:'https://example.com'})
  await saveCompanyConditions(db,'me','c1',{...values,updated_at:time})
  const saved=await companyConditions(db,'me','c1')
  assert.equal(saved.fixed_overtime_pay,0);assert.equal(saved.annual_holidays,null)
  await assert.rejects(companyConditions(db,'other','c1'),/見つかりません/)
})
test('応募前・業界・職種・並び順のフィルターを所有者条件と併用できる',t=>{
  const {sqlite}=fixture(t)
  const q=companyListQueries({uid:'me',search:'',room:null,status:'not_applied',industry:'IT',jobType:'開発',sort:'name',page:1,limit:20})
  assert.deepEqual(sqlite.prepare(q.listSql).all(...q.listArgs).map(row=>row.id),['c3'])
  assert.equal(sqlite.prepare(q.countSql).get(...q.countArgs).total,1)
})
test('振り返りは同じ日付に一件、本人以外へ非公開で退会時に消える',async t=>{
  const {sqlite,db}=fixture(t)
  const row={id:'r1',recorded_on:'2025-11-02',mood:'tired',memo:'メモ',achievement:'ES',created_at:time,updated_at:time}
  await saveReflection(db,'me',row)
  await saveReflection(db,'me',{...row,id:'r2',mood:'good'})
  assert.equal((await listReflections(db,'me')).length,1)
  assert.equal((await listReflections(db,'me'))[0].mood,'good')
  assert.equal((await listReflections(db,'other')).length,0)
  sqlite.prepare('DELETE FROM users WHERE id=?').run('me')
  assert.equal((await listReflections(db,'me')).length,0)
})
test('分析・面接検索・出力は本人の応募だけを対象にする',async t=>{
  const {sqlite,db}=fixture(t)
  for(const [id,application] of [['i1','a1'],['i2','a2']]) sqlite.prepare('INSERT INTO selection_steps(id,application_id,step_name,sort_order,result,performed_on,questions_text,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(id,application,'一次面接',1,'passed','2025-11-02','設計',time,time)
  assert.deepEqual((await interviewRecords(db,'me','設計',null)).map(row=>row.id),['i1'])
  const [applications,companies,steps]=await analyticsRecords(db,'me','2025-01-01','2025-12-31','main')
  assert.equal(applications[0].count,1);assert.equal(companies[0].count,1);assert.equal(steps[0].count,1)
  const exported=await exportRecords(db,'me')
  assert.deepEqual(exported[1].map(row=>row.id),['a1'])
})
test('CSV数式対策、引用符・改行、Googleカレンダーの日付・時刻',()=>{
  const csv=createCsv(['name','pay'],[{name:'=SUM(1,2)',pay:0},{name:'A"社\nB',pay:null}])
  assert.ok(csv.startsWith('\ufeff'));assert.ok(csv.includes("'=SUM(1,2)"));assert.ok(csv.includes('"A""社\nB"'))
  const url=new URL(googleCalendarUrl({title:'面接',scheduledOn:'2025-12-31',startTime:'23:45',endTime:null}))
  assert.equal(url.searchParams.get('dates'),'20251231T234500/20260101T004500')
  assert.equal(url.searchParams.get('ctz'),'Asia/Tokyo')
  assert.equal(new URL(googleCalendarUrl({title:'終日',scheduledOn:'2025-12-31',startTime:null})).searchParams.get('dates'),'20251231/20260101')
})


test('相棒は本人の今日の気分と直近3日間の選考結果だけを返し、設定OFFなら参照しない', async t => {
  const { sqlite, db } = fixture(t)
  const day = '2026-12-25'
  const insertStep = sqlite.prepare('INSERT INTO selection_steps(id,application_id,step_name,sort_order,result,performed_on,result_on,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
  // 古い本人の通過と、他人の直近結果は無視する。
  insertStep.run('old','a1','一次',1,'passed','2026-12-01','2026-12-01',time,time)
  insertStep.run('private','a2','一次',1,'passed',day,day,time,time)
  await saveReflection(db,'other',{id:'private-reflection',recorded_on:day,mood:'difficult',memo:'秘密',achievement:null,created_at:time,updated_at:time})
  assert.deepEqual(await loadBuddyContext(db,'me',day), {eventsEnabled:true,animationsEnabled:true,mood:null,recentResult:null})
  await saveReflection(db,'me',{id:'my-reflection',recorded_on:day,mood:'tired',memo:'非公開メモ',achievement:'努力',created_at:time,updated_at:time})
  insertStep.run('recent','a1','二次',2,'passed','2026-12-24','2026-12-24',time,time)
  assert.deepEqual(await loadBuddyContext(db,'me',day), {eventsEnabled:true,animationsEnabled:true,mood:'tired',recentResult:'passed'})
  sqlite.prepare("UPDATE applications SET status='offered',ended_on=? WHERE id='a1'").run(day)
  assert.equal((await loadBuddyContext(db,'me',day)).recentResult,'offered')
  assert.equal((await loadBuddyContext(db,'other',day)).mood,'difficult')

  sqlite.prepare("UPDATE user_settings SET animations_enabled=0 WHERE user_id='me'").run()
  assert.equal((await loadBuddyContext(db,'me',day)).animationsEnabled,false)
  sqlite.prepare("UPDATE user_settings SET events_enabled=0 WHERE user_id='me'").run()
  const queries=[]
  const spy={prepare(sql){queries.push(sql); return db.prepare(sql)}}
  assert.deepEqual(await loadBuddyContext(spy,'me',day), {eventsEnabled:false,animationsEnabled:false,mood:null,recentResult:null})
  assert.equal(queries.length,1)
  assert.match(queries[0], /user_settings/)
})

test('相棒のメッセージは休息を優先し、選考結果・面接予定・気分に応じて切り替わる', () => {
  const context = {eventsEnabled:true,animationsEnabled:true,mood:null,recentResult:null}
  assert.equal(buddyMessageSet(undefined,true).tone,'neutral')
  assert.equal(buddyMessageSet({...context,eventsEnabled:false,recentResult:'offered'},true).tone,'neutral')
  assert.equal(buddyMessageSet({...context,mood:'difficult',recentResult:'offered'},true).tone,'rest')
  assert.equal(buddyMessageSet({...context,mood:'tired',recentResult:'passed'},true).tone,'rest')
  assert.equal(buddyMessageSet({...context,recentResult:'offered'},true).tone,'cheer')
  assert.match(buddyMessageSet({...context,recentResult:'passed'},true).words[0],/通過/)
  assert.equal(buddyMessageSet({...context,recentResult:'rejected'},false).tone,'rest')
  assert.equal(buddyMessageSet(context,true).tone,'focus')
  assert.equal(buddyMessageSet({...context,mood:'good'},false).tone,'cheer')
  assert.equal(buddyMessageSet(context,false).tone,'neutral')
})
