import {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {EmailAuthProvider,reauthenticateWithCredential,signOut} from 'firebase/auth'
import {auth} from '../../lib/firebase'
import {api} from '../../lib/api'
import {useResource} from '../../hooks/useResource'
import type {Settings,Profile} from '../../types/domain'
import { Card, Field, Form, Header, Loading } from '../../components/ui'
import { value, optional } from '../../lib/formData'
export function SettingsPage(){
  const p=useResource<Profile>('/users/me'),s=useResource<Settings>('/settings'),navigate=useNavigate(),[notice,setNotice]=useState(''),[deleting,setDeleting]=useState(false)
  if(!p.data||!s.data)return <Loading error={p.error??s.error} retry={()=>{p.refresh();s.refresh()}}/>
  return <><Header title="設定" back="/"/><Card><Form onSave={async f=>{
    setNotice('');const year=optional(f,'graduationYear')
    await api('/users/me','PATCH',{displayName:optional(f,'displayName'),graduationYear:year?Number(year):null})
    try{await api('/settings','PATCH',{eventsEnabled:f.has('eventsEnabled'),animationsEnabled:f.has('animationsEnabled')})}catch{throw new Error('プロフィールは保存されましたが、演出設定の保存に失敗しました。もう一度保存してください。')}
    setNotice('保存しました')
  }}><h2>アカウント</h2><Field label="表示名"><input name="displayName" maxLength={50} defaultValue={p.data.displayName??''}/></Field><Field label="卒業予定年"><input name="graduationYear" type="number" min={2000} max={2200} defaultValue={p.data.graduationYear??''}/></Field><h2>アプリ設定</h2><label><input type="checkbox" name="eventsEnabled" defaultChecked={s.data.eventsEnabled}/> 感情イベント</label><label><input type="checkbox" name="animationsEnabled" defaultChecked={s.data.animationsEnabled}/> アニメーション</label></Form><p role="status">{notice}</p></Card><Card><button onClick={async()=>{if(confirm('ログアウトしますか？')){try{await signOut(auth);navigate('/login')}catch{setNotice('ログアウトに失敗しました')}}}}>ログアウト</button> <button onClick={()=>setDeleting(true)}>アカウント削除</button></Card>{deleting&&<Card><h2>アカウント削除</h2><p>企業・応募・選考・予定などの全データが削除されます。この操作は元に戻せません。</p><Form label="アカウントを削除する" onSave={async f=>{
    if(!confirm('本当にアカウントを削除しますか？'))return
    const u=auth.currentUser;if(!u?.email)throw new Error('再ログインしてください')
    await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,value(f,'password')))
    await u.getIdToken(true)
    const result=await api<{status:string}|undefined>('/users/me','DELETE')
    await signOut(auth);navigate('/login',{replace:true,state:{deletion:result?'削除を受け付けました。処理完了まで時間がかかる場合があります。':'アカウントを削除しました。'}})
  }}><Field label="現在のパスワード"><input name="password" type="password" autoComplete="current-password" required/></Field></Form><button onClick={()=>setDeleting(false)}>キャンセル</button></Card>}</>
}
