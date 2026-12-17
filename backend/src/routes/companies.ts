import { Hono } from 'hono'
import type { Env } from '../types'
import { all, bad, body, characters, choice, insert, now, ok, one, read, rooms, stamp, statement, text, update, days, today, type Row } from '../lib/http'
import { applicationFields } from './applications'
const app=new Hono<Env>()
export const ownCompany=(db:D1Database,uid:string,id:string)=>one(db,'SELECT * FROM companies WHERE id=? AND user_id=?',id,uid)
function fields(b:Row,old:Row={}){
  const get=(k:string)=>read(b,old,k)
  const url=text(get('website_url'),2048)
  if(url){try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))bad('URLはhttp/httpsのみです')}catch{bad('URLを確認してください')}}
  return {name:text(get('name'),200,true),character_id:choice(get('character_id'),characters),room_code:choice(get('room_code'),rooms,true),website_url:url,industry:text(get('industry'),100),job_type:text(get('job_type'),100),memo:text(get('memo'),2000)}
}
export function summary(a:Row){return {...a,elapsed_days:days(a.applied_on,a.ended_on??today())}}
const latest=(db:D1Database,id:string)=>statement(db,'SELECT * FROM applications WHERE company_id=? ORDER BY applied_on DESC,created_at DESC,id DESC LIMIT 1',id).first<Row>()
app.get('/',async c=>{
  const db=c.env.devpath_db,uid=c.get('uid')
  const page=Number(c.req.query('page')??1),limit=Number(c.req.query('limit')??20)
  if(!Number.isSafeInteger(page)||page<1||page>1000000||!Number.isInteger(limit)||limit<1||limit>100)bad('ページ指定が不正です')
  const search=text(c.req.query('search'),200)??'',room=c.req.query('room')
  const filters=['user_id=?','instr(lower(name),lower(?))>0'],args:unknown[]=[uid,search]
  if(room==='unassigned')filters.push('room_code IS NULL')
  else if(room){filters.push('room_code=?');args.push(choice(room,rooms))}
  const where=filters.join(' AND ')
  const count=await one(db,'SELECT count(*) AS total FROM companies WHERE '+where,...args)
  const rows=await all(db,'SELECT * FROM companies WHERE '+where+' ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?',...args,limit,(page-1)*limit)
  const items=await Promise.all(rows.map(async r=>{const a=await latest(db,r.id);return {...r,latest_application:a?summary(a):null}}))
  return ok(c,{items,page,limit,total:count.total})
})
app.post('/',async c=>{
  const db=c.env.devpath_db,b=await body(c),company={...stamp(),user_id:c.get('uid'),...fields(b)}
  const ops=[insert(db,'companies',company)]
  if(b.initialApplication!==undefined&&b.initialApplication!==null){
    if(typeof b.initialApplication!=='object'||Array.isArray(b.initialApplication))bad('初回応募を確認してください')
    ops.push(insert(db,'applications',{...stamp(),company_id:company.id,...applicationFields(b.initialApplication)}))
  }
  await db.batch(ops);return ok(c,company,201)
})
app.get('/:id',async c=>{
  const db=c.env.devpath_db,r=await ownCompany(db,c.get('uid'),c.req.param('id')),a=await latest(db,r.id)
  return ok(c,{...r,latest_application:a?summary(a):null})
})
app.patch('/:id',async c=>{
  const db=c.env.devpath_db,r=await ownCompany(db,c.get('uid'),c.req.param('id'))
  await update(db,'companies',{...fields(await body(c),r),updated_at:now()},'id=? AND user_id=?',r.id,c.get('uid')).run()
  return ok(c,await ownCompany(db,c.get('uid'),r.id))
})
app.delete('/:id',async c=>{
  const db=c.env.devpath_db,r=await ownCompany(db,c.get('uid'),c.req.param('id'))
  await statement(db,'DELETE FROM companies WHERE id=? AND user_id=?',r.id,c.get('uid')).run();return c.body(null,204)
})
app.get('/:id/applications',async c=>{
  const db=c.env.devpath_db,r=await ownCompany(db,c.get('uid'),c.req.param('id'))
  return ok(c,(await all(db,'SELECT * FROM applications WHERE company_id=? ORDER BY applied_on DESC,created_at DESC,id DESC',r.id)).map(summary))
})
app.post('/:id/applications',async c=>{
  const db=c.env.devpath_db,r=await ownCompany(db,c.get('uid'),c.req.param('id'))
  const a={...stamp(),company_id:r.id,...applicationFields(await body(c))}
  await insert(db,'applications',a).run();return ok(c,summary(a),201)
})
export default app
