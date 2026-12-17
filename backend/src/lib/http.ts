import type { Context } from 'hono'
import type { Env } from '../types'
export class ApiError extends Error {
  constructor(public status: 400|401|403|404|409|500|503, public code: string, message: string) { super(message) }
}
export function bad(message: string): never { throw new ApiError(400, 'VALIDATION_ERROR', message) }
export function missing(): never { throw new ApiError(404, 'NOT_FOUND', '対象が見つかりません') }
export function conflict(message: string): never { throw new ApiError(409, 'CONFLICT', message) }
export type Row = Record<string, any>
export const now = () => new Date().toISOString()
export const today = () => new Date(Date.now()+9*3600000).toISOString().slice(0,10)
export const days = (a: string, b: string) => (Date.parse(b)-Date.parse(a))/86400000
export const camel = (s:string) => s.replace(/_([a-z])/g,(_,x:string)=>x.toUpperCase())
export function output(value:any):any {
  if (Array.isArray(value)) return value.map(output)
  if (value && typeof value==='object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[camel(k),output(v)]))
  return value
}
export const ok = (c:Context<Env>,data:unknown,status:200|201=200) => c.json({data:output(data)},status)
export async function body(c:Context<Env>):Promise<Row> {
  let b: unknown
  try { b=await c.req.json() } catch { bad('JSONを確認してください') }
  if (!b || typeof b!=='object' || Array.isArray(b)) bad('JSONオブジェクトが必要です')
  return b as Row
}
export function text(v:unknown,max:number,required=false):string|null {
  if(v===null||v===undefined||v==='') { if(required) bad('必須項目を入力してください'); return null }
  if(typeof v!=='string'||v.length>max||(!v.trim()&&required)) bad('文字数・形式を確認してください')
  return v.trim()||null
}
export function choice(v:unknown,values:readonly string[],nullable=false):string|null {
  if(nullable&&(v===null||v===undefined||v==='')) return null
  if(typeof v!=='string'||!values.includes(v)) bad('選択値が不正です')
  return v
}
export function date(v:unknown,required=false):string|null {
  const s=text(v,10,required); if(!s) return null
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s) bad('日付を確認してください')
  return s
}
export function time(v:unknown):string|null {
  const s=text(v,5); if(s&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) bad('時刻を確認してください'); return s
}
export const rooms=['first_choice','second_choice','interested','applied'] as const
export const characters=['chick','bear','rabbit','penguin','fox','cat','dog','frog'] as const
export const statuses=['in_progress','offered','rejected','withdrawn'] as const
export const types=['main','internship','other'] as const
export const results=['pending','passed','failed'] as const
export const events=['interview','info_session','es_deadline','other'] as const
export function read(b:Row,old:Row,key:string) {return Object.prototype.hasOwnProperty.call(b,camel(key))?b[camel(key)]:old[key]}
export function statement(db:D1Database,sql:string,...args:unknown[]) {return db.prepare(sql).bind(...args)}
export async function one(db:D1Database,sql:string,...args:unknown[]):Promise<Row> {const r=await statement(db,sql,...args).first<Row>();if(!r)missing();return r}
export async function all(db:D1Database,sql:string,...args:unknown[]):Promise<Row[]> {return (await statement(db,sql,...args).all<Row>()).results}
export function insert(db:D1Database,table:string,row:Row) {const k=Object.keys(row);return statement(db,'INSERT INTO '+table+' ('+k.join(',')+') VALUES ('+k.map(()=>'?').join(',')+')',...Object.values(row))}
export function update(db:D1Database,table:string,row:Row,where:string,...args:unknown[]) {return statement(db,'UPDATE '+table+' SET '+Object.keys(row).map(k=>k+'=?').join(',')+' WHERE '+where,...Object.values(row),...args)}
export const stamp=()=>({id:crypto.randomUUID(),created_at:now(),updated_at:now()})
