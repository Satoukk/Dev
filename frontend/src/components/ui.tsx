import {useState,useRef} from 'react'
import type {ReactNode,FormEvent} from 'react'
import {Link} from 'react-router-dom'
import {motion} from 'motion/react'
import styles from './ui.module.css'
import {characters} from '../lib/constants'
export function Header({title,back,action}:{title:string;back?:string;action?:ReactNode}){return <div className={styles.heading}>{back&&<Link to={back} aria-label="戻る">←</Link>}<h1>{title}</h1>{action}</div>}
export function Card({children}:{children:ReactNode}){return <section className={styles.card}>{children}</section>}
export function Field({label,children}:{label:string;children:ReactNode}){return <label className={styles.field}><span>{label}</span>{children}</label>}
export function Select({name,options,value,defaultValue,onChange,empty}:{name:string;options:Record<string,string>;value?:string;defaultValue?:string;onChange?:(value:string)=>void;empty?:string}){return <select name={name} value={value} defaultValue={defaultValue} onChange={e=>onChange?.(e.target.value)}>{empty!==undefined&&<option value="">{empty}</option>}{Object.entries(options).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>}
export function Loading({error,retry}:{error?:string;retry?:()=>void}){return error?<div role="alert" className={styles.notice}>{error}{retry&&<button onClick={retry}>再試行</button>}</div>:<p role="status" className={styles.muted}>読み込み中…</p>}
export function Empty({children}:{children:ReactNode}){return <p className={styles.muted}>{children}</p>}
export const value=(f:FormData,key:string)=>String(f.get(key)??'')
export const optional=(f:FormData,key:string)=>value(f,key).trim()||null
export function Form({children,onSave,label='保存する',className}:{children:ReactNode;onSave:(data:FormData)=>Promise<unknown>;label?:string;className?:string}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');const lock=useRef(false)
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current)return;const data=new FormData(e.currentTarget);lock.current=true;setBusy(true);setError('');try{await onSave(data)}catch(err){setError(err instanceof Error?err.message:'保存できませんでした')}finally{lock.current=false;setBusy(false)}}
  return <form onSubmit={submit} className={className??styles.form}><fieldset disabled={busy} className={styles.fieldset}>{children}<button className={styles.primary} type="submit">{busy?'処理中…':label}</button></fieldset>{error&&<p role="alert" className={styles.notice}>{error}</p>}</form>
}
export function DeleteButton({message,action,children='削除する'}:{message:string;action:()=>Promise<unknown>;children?:ReactNode}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  return <><button type="button" className={styles.danger} disabled={busy} onClick={async()=>{if(!confirm(message))return;setBusy(true);setError('');try{await action()}catch(e){setError(e instanceof Error?e.message:'削除に失敗しました')}finally{setBusy(false)}}}>{busy?'処理中…':children}</button>{error&&<p role="alert">{error}</p>}</>
}
export function Character({id,size=48}:{id:string;size?:number}){const key=id in characters?id:'chick';return <img width={size} height={size} className={styles.pixel} alt={characters[key as keyof typeof characters]} src={'/characters/'+key+'.svg'}/>}
export function Overlay({message,character,onClose,animate=true,kind='result'}:{message:string;character:string;onClose:()=>void;animate?:boolean;kind?:'result'|'eat'|'fly'}){
  return <div className={styles.backdrop} onClick={onClose}><div role="dialog" aria-modal="true" aria-label={message} className={styles.modal} onClick={e=>e.stopPropagation()}><motion.div initial={animate?{scale:.3,y:24}:false} animate={animate?kind==='fly'?{y:[24,-65,0],rotate:[0,20,0]}:kind==='eat'?{scale:[1,.3,1]}:{scale:[.3,1.15,1],y:0}:undefined} transition={{duration:0.7}}><Character id={character} size={100}/></motion.div><h2>{message}</h2><button className={styles.primary} onClick={onClose}>閉じる</button></div></div>
}
