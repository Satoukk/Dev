import type { Bindings } from '../types'
import { all,now,statement } from '../lib/http'
const enc=new TextEncoder()
const base64=(b:Uint8Array)=>btoa(String.fromCharCode(...b)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')
const json=(v:unknown)=>base64(enc.encode(JSON.stringify(v)))
export async function adminToken(env:Bindings){
  if(!env.FIREBASE_SERVICE_ACCOUNT_EMAIL||!env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY)throw new Error('Admin configuration missing')
  const t=Math.floor(Date.now()/1000),aud='https://oauth2.googleapis.com/token'
  const payload=json({alg:'RS256',typ:'JWT'})+'.'+json({iss:env.FIREBASE_SERVICE_ACCOUNT_EMAIL,scope:'https://www.googleapis.com/auth/identitytoolkit',aud,iat:t,exp:t+3600})
  const pem=env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY.replace(/\\n/g,'\n').replace(/-----[^-]+-----|\s/g,'')
  const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign'])
  const signature=base64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(payload))))
  const r=await fetch(aud,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:payload+'.'+signature})})
  if(!r.ok)throw new Error('Admin authentication failed')
  const j=await r.json() as {access_token?:string};if(!j.access_token)throw new Error('Admin authentication failed')
  return j.access_token
}
export async function processDeletion(env:Bindings,uid:string){
  const db=env.devpath_db,t=now(),lease=new Date(Date.now()+5*60000).toISOString()
  const claim=await statement(db,"UPDATE account_deletion_jobs SET status='deleting_d1',attempt_count=attempt_count+1,next_retry_at=?,updated_at=? WHERE user_id=? AND status!='completed' AND (next_retry_at IS NULL OR next_retry_at<=?)",lease,t,uid,t).run()
  if(!claim.meta.changes)return
  try{
    await db.batch([statement(db,'DELETE FROM users WHERE id=?',uid),statement(db,"UPDATE account_deletion_jobs SET status='deleting_firebase',updated_at=? WHERE user_id=? AND next_retry_at=?",now(),uid,lease)])
    const token=await adminToken(env)
    const r=await fetch('https://identitytoolkit.googleapis.com/v1/projects/'+encodeURIComponent(env.FIREBASE_PROJECT_ID)+'/accounts:delete',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({localId:uid})})
    if(!r.ok){const j=await r.json() as {error?:{message?:string}};if(j.error?.message!=='USER_NOT_FOUND')throw new Error('Firebase deletion failed')}
    await statement(db,"UPDATE account_deletion_jobs SET status='completed',completed_at=?,updated_at=?,next_retry_at=NULL,last_error=NULL WHERE user_id=? AND next_retry_at=?",now(),now(),uid,lease).run()
  }catch{
    await statement(db,"UPDATE account_deletion_jobs SET status='retry_wait',next_retry_at=?,last_error='Deletion failed; check admin configuration',updated_at=? WHERE user_id=? AND next_retry_at=?",new Date(Date.now()+5*60000).toISOString(),now(),uid,lease).run()
  }
}
export async function retryDeletions(env:Bindings){
  const jobs=await all(env.devpath_db,"SELECT user_id FROM account_deletion_jobs WHERE status!='completed' AND (next_retry_at IS NULL OR next_retry_at<=?) ORDER BY created_at LIMIT 10",now())
  for(const j of jobs)await processDeletion(env,j.user_id)
}
