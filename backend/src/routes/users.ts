import { Hono } from 'hono'
import type { Env } from '../types'
import { ApiError,bad,body,now,ok,one,read,statement,text,update } from '../lib/http'
import { processDeletion } from '../services/deletion'
const users=new Hono<Env>(),settings=new Hono<Env>()
users.post('/me/initialize',async c=>{
  const db=c.env.devpath_db,uid=c.get('uid'),t=now()
  await db.batch([
    statement(db,'INSERT OR IGNORE INTO users(id,created_at,updated_at) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM account_deletion_jobs WHERE user_id=?)',uid,t,t,uid),
    statement(db,'INSERT OR IGNORE INTO user_settings(user_id,created_at,updated_at) SELECT id,?,? FROM users WHERE id=?',t,t,uid)])
  return ok(c,await one(db,'SELECT * FROM users WHERE id=?',uid))
})
users.get('/me',async c=>ok(c,await one(c.env.devpath_db,'SELECT * FROM users WHERE id=?',c.get('uid'))))
users.patch('/me',async c=>{
  const db=c.env.devpath_db,uid=c.get('uid'),old=await one(db,'SELECT * FROM users WHERE id=?',uid),b=await body(c)
  const year=read(b,old,'graduation_year')
  if(year!==null&&(!Number.isInteger(year)||year<2000||year>2200))bad('卒業予定年は2000〜2200年です')
  await update(db,'users',{display_name:text(read(b,old,'display_name'),50),graduation_year:year,updated_at:now()},'id=?',uid).run()
  return ok(c,await one(db,'SELECT * FROM users WHERE id=?',uid))
})
users.delete('/me',async c=>{
  const db=c.env.devpath_db,uid=c.get('uid')
  if(Date.now()/1000-c.get('authTime')>300)throw new ApiError(401,'RECENT_LOGIN_REQUIRED','再ログインしてください')
  if(!c.env.FIREBASE_SERVICE_ACCOUNT_EMAIL||!c.env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY)throw new ApiError(503,'ADMIN_NOT_CONFIGURED','退会処理の管理設定が必要です')
  const t=now()
  await statement(db,'INSERT OR IGNORE INTO account_deletion_jobs(id,user_id,created_at,updated_at) VALUES(?,?,?,?)',crypto.randomUUID(),uid,t,t).run()
  await processDeletion(c.env,uid)
  const job=await one(db,'SELECT status FROM account_deletion_jobs WHERE user_id=?',uid)
  if(job.status==='completed')return c.body(null,204)
  return c.json({data:{status:job.status}},202)
})
const format=(r:Record<string,any>)=>({...r,events_enabled:!!r.events_enabled,animations_enabled:!!r.animations_enabled})
settings.get('/',async c=>ok(c,format(await one(c.env.devpath_db,'SELECT * FROM user_settings WHERE user_id=?',c.get('uid')))))
settings.patch('/',async c=>{
  const db=c.env.devpath_db,uid=c.get('uid'),old=format(await one(db,'SELECT * FROM user_settings WHERE user_id=?',uid)),b=await body(c)
  const e=read(b,old,'events_enabled'),a=read(b,old,'animations_enabled')
  if(typeof e!=='boolean'||typeof a!=='boolean')bad('設定はtrue/falseで指定してください')
  await update(db,'user_settings',{events_enabled:Number(e),animations_enabled:Number(a),updated_at:now()},'user_id=?',uid).run()
  return ok(c,format(await one(db,'SELECT * FROM user_settings WHERE user_id=?',uid)))
})
export {users,settings}
