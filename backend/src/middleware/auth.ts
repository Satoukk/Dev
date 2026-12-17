import type { MiddlewareHandler } from 'hono'
import type { Env } from '../types'
import { ApiError, statement } from '../lib/http'
type Claims={iss:string;aud:string;sub:string;exp:number;iat:number;auth_time:number;email_verified?:boolean}
const unauthorized=()=>new ApiError(401,'UNAUTHORIZED','ログインし直してください')
let cache:{keys:(JsonWebKey&{kid?:string})[];expires:number}|undefined
const decode=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))
const json=(s:string)=>JSON.parse(new TextDecoder().decode(decode(s)))
async function verify(token:string,project:string):Promise<Claims>{
  const parts=token.split('.'); if(parts.length!==3)throw unauthorized()
  let h:any,p:Claims
  try{h=json(parts[0]);p=json(parts[1])}catch{throw unauthorized()}
  const t=Math.floor(Date.now()/1000)
  if(!h||h.alg!=='RS256'||typeof h.kid!=='string'||!p||p.iss!=='https://securetoken.google.com/'+project||p.aud!==project||typeof p.sub!=='string'||!p.sub||p.sub.length>128||!Number.isInteger(p.exp)||p.exp<=t||!Number.isInteger(p.iat)||p.iat>t+60||!Number.isInteger(p.auth_time)||p.auth_time>t+60)throw unauthorized()
  if(!cache||cache.expires<Date.now()||!cache.keys.some(k=>k.kid===h.kid)){
    const r=await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
    if(!r.ok)throw new ApiError(503,'AUTH_UNAVAILABLE','認証サービスに接続できません')
    const j=await r.json() as {keys:(JsonWebKey&{kid?:string})[]}
    const age=Number(r.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]??300)
    cache={keys:j.keys,expires:Date.now()+Math.min(age,3600)*1000}
  }
  const jwk=cache.keys.find(k=>k.kid===h.kid);if(!jwk)throw unauthorized()
  try{
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
    if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])))throw unauthorized()
  }catch{throw unauthorized()}
  return p
}
export const auth:MiddlewareHandler<Env>=async(c,next)=>{
  const token=c.req.header('Authorization')?.match(/^Bearer (\S+)$/)?.[1]
  if(!token)throw unauthorized()
  if(!c.env.FIREBASE_PROJECT_ID||!c.env.FIREBASE_API_KEY)throw new ApiError(503,'AUTH_UNAVAILABLE','Firebaseの設定が必要です')
  const p=await verify(token,c.env.FIREBASE_PROJECT_ID)
  const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(c.env.FIREBASE_API_KEY),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})})
  if(!r.ok){if(r.status>=500||r.status===429)throw new ApiError(503,'AUTH_UNAVAILABLE','認証サービスに接続できません');throw unauthorized()}
  const j=await r.json() as {users?:{localId:string;disabled?:boolean;validSince?:string;emailVerified?:boolean}[]}
  const user=j.users?.find(u=>u.localId===p.sub)
  if(!user||user.disabled||Number(user.validSince??0)>p.auth_time)throw unauthorized()
  const init=c.req.method==='POST'&&c.req.path==='/api/v1/users/me/initialize'
  if(!init&&(!p.email_verified||!user.emailVerified))throw new ApiError(403,'EMAIL_NOT_VERIFIED','メール確認を完了してください')
  const job=await statement(c.env.devpath_db,'SELECT status FROM account_deletion_jobs WHERE user_id=?',p.sub).first()
  if(job&&!(c.req.method==='DELETE'&&c.req.path==='/api/v1/users/me'))throw new ApiError(409,'ACCOUNT_DELETING','アカウント削除処理中です')
  c.set('uid',p.sub);c.set('authTime',p.auth_time);await next()
}
