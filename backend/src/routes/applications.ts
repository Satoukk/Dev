import { Hono } from 'hono'
import type { Env } from '../types'
import { all,bad,body,choice,conflict,date,days,insert,now,ok,one,read,results,stamp,statement,statuses,text,today,types,update,type Row } from '../lib/http'
export const ownApplication=(db:D1Database,uid:string,id:string)=>one(db,'SELECT a.* FROM applications a JOIN companies c ON c.id=a.company_id WHERE a.id=? AND c.user_id=?',id,uid)
const ownStep=(db:D1Database,uid:string,id:string)=>one(db,'SELECT s.* FROM selection_steps s JOIN applications a ON a.id=s.application_id JOIN companies c ON c.id=a.company_id WHERE s.id=? AND c.user_id=?',id,uid)
const summary=(a:Row)=>({...a,elapsed_days:days(a.applied_on,a.ended_on??today())})
export function applicationFields(b:Row,old:Row={}){
  const get=(k:string)=>read(b,old,k),applied=date(get('applied_on'),true)!
  if(applied>today())bad('応募日は今日以前にしてください')
  const status=choice(get('status')??'in_progress',statuses)!
  const ended=status==='in_progress'?null:status===old.status?old.ended_on:today()
  if(ended&&ended<applied)bad('応募日が終了日より後です')
  return {application_label:text(get('application_label'),100,true),application_type:choice(get('application_type'),types),position_name:text(get('position_name'),100),applied_on:applied,status,ended_on:ended,memo:text(get('memo'),2000)}
}
function stepFields(b:Row,old:Row={}){
  const get=(k:string)=>read(b,old,k)
  return {step_name:text(get('step_name'),100,true),result:choice(get('result')??'pending',results),performed_on:date(get('performed_on')),result_on:date(get('result_on')),questions_text:text(get('questions_text'),5000),answers_text:text(get('answers_text'),5000),memo:text(get('memo'),2000)}
}
function reject(db:D1Database,a:Row,b:Row){
  if(['offered','withdrawn'].includes(a.status)&&b.confirmRejection!==true)conflict('内定・辞退済みの応募を不合格に変更するには確認が必要です')
  return statement(db,"UPDATE applications SET status='rejected', ended_on=CASE WHEN status='rejected' THEN ended_on ELSE ? END, updated_at=? WHERE id=?",today(),now(),a.id)
}
const app=new Hono<Env>(),steps=new Hono<Env>()
app.get('/:id',async c=>ok(c,summary(await ownApplication(c.env.devpath_db,c.get('uid'),c.req.param('id')))))
app.patch('/:id',async c=>{
  const db=c.env.devpath_db,a=await ownApplication(db,c.get('uid'),c.req.param('id')),b=await body(c)
  const row=applicationFields(b,a)
  const r=await update(db,'applications',{...row,updated_at:now()},'id=? AND updated_at=?',a.id,a.updated_at).run()
  if(!r.meta.changes)conflict('他の操作で更新されました。再読み込みしてください')
  return ok(c,summary(await ownApplication(db,c.get('uid'),a.id)))
})
app.delete('/:id',async c=>{
  const db=c.env.devpath_db,a=await ownApplication(db,c.get('uid'),c.req.param('id'))
  await statement(db,'DELETE FROM applications WHERE id=?',a.id).run();return c.body(null,204)
})
app.get('/:id/steps',async c=>{
  const db=c.env.devpath_db,a=await ownApplication(db,c.get('uid'),c.req.param('id'))
  return ok(c,await all(db,'SELECT * FROM selection_steps WHERE application_id=? ORDER BY sort_order',a.id))
})
app.post('/:id/steps',async c=>{
  const db=c.env.devpath_db,a=await ownApplication(db,c.get('uid'),c.req.param('id')),b=await body(c)
  const s={...stamp(),application_id:a.id,...stepFields(b)}
  const op=statement(db,'INSERT INTO selection_steps (id,application_id,step_name,result,performed_on,result_on,questions_text,answers_text,memo,created_at,updated_at,sort_order) SELECT ?,?,?,?,?,?,?,?,?,?,?,COALESCE(MAX(sort_order),0)+1 FROM selection_steps WHERE application_id=?',s.id,a.id,s.step_name,s.result,s.performed_on,s.result_on,s.questions_text,s.answers_text,s.memo,s.created_at,s.updated_at,a.id)
  const ops=[op];if(s.result==='failed')ops.push(reject(db,a,b))
  await db.batch(ops);return ok(c,await ownStep(db,c.get('uid'),s.id),201)
})
steps.patch('/:id',async c=>{
  const db=c.env.devpath_db,s=await ownStep(db,c.get('uid'),c.req.param('id')),a=await ownApplication(db,c.get('uid'),s.application_id),b=await body(c)
  const row=stepFields(b,s),ops=[update(db,'selection_steps',{...row,updated_at:now()},'id=?',s.id)]
  if(row.result==='failed'&&s.result!=='failed')ops.push(reject(db,a,b))
  await db.batch(ops);return ok(c,await ownStep(db,c.get('uid'),s.id))
})
steps.delete('/:id',async c=>{
  const db=c.env.devpath_db,s=await ownStep(db,c.get('uid'),c.req.param('id'))
  await statement(db,'DELETE FROM selection_steps WHERE id=?',s.id).run();return c.body(null,204)
})
export {steps}
export default app
