import { Hono } from 'hono'
import type { Env } from '../types'
import { all,bad,body,choice,date,events,insert,now,ok,one,read,stamp,statement,text,time,update,type Row } from '../lib/http'
import { ownApplication } from './applications'
import { ownCompany } from './companies'
const app=new Hono<Env>()
async function fields(db:D1Database,uid:string,b:Row,old:Row={}){
  const get=(k:string)=>read(b,old,k)
  let company=text(get('company_id'),128)
  const application=text(get('application_id'),128)
  if(application){const a=await ownApplication(db,uid,application);if('companyId' in b&&company&&company!==a.company_id)bad('応募と企業が一致しません');company=a.company_id}
  if(company)await ownCompany(db,uid,company)
  const start=time(get('start_time')),end=time(get('end_time'))
  if(start&&end&&end<=start)bad('終了時刻は開始時刻より後にしてください')
  return {company_id:company,application_id:application,title:text(get('title'),200,true),event_type:choice(get('event_type'),events),scheduled_on:date(get('scheduled_on'),true),start_time:start,end_time:end,memo:text(get('memo'),2000)}
}
app.get('/',async c=>{
  const from=date(c.req.query('from'),true)!,to=date(c.req.query('to'),true)!
  if(from>to||(Date.parse(to)-Date.parse(from))/86400000>366)bad('期間を確認してください（最大366日）')
  return ok(c,await all(c.env.devpath_db,'SELECT * FROM schedules WHERE user_id=? AND scheduled_on BETWEEN ? AND ? ORDER BY scheduled_on,start_time,id',c.get('uid'),from,to))
})
app.post('/',async c=>{
  const db=c.env.devpath_db,uid=c.get('uid'),r={...stamp(),user_id:uid,...await fields(db,uid,await body(c))}
  await insert(db,'schedules',r).run();return ok(c,r,201)
})
app.patch('/:id',async c=>{
  const db=c.env.devpath_db,uid=c.get('uid'),old=await one(db,'SELECT * FROM schedules WHERE id=? AND user_id=?',c.req.param('id'),uid)
  await update(db,'schedules',{...await fields(db,uid,await body(c),old),updated_at:now()},'id=? AND user_id=?',old.id,uid).run()
  return ok(c,await one(db,'SELECT * FROM schedules WHERE id=? AND user_id=?',old.id,uid))
})
app.delete('/:id',async c=>{
  const db=c.env.devpath_db,uid=c.get('uid'),old=await one(db,'SELECT * FROM schedules WHERE id=? AND user_id=?',c.req.param('id'),uid)
  await statement(db,'DELETE FROM schedules WHERE id=? AND user_id=?',old.id,uid).run();return c.body(null,204)
})
export default app
