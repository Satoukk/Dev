import {useState} from 'react'
import {Link,Navigate,useLocation,useNavigate} from 'react-router-dom'
import {createUserWithEmailAndPassword,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut} from 'firebase/auth'
import {auth} from '../../lib/firebase'
import {useAuth} from './AuthContext'
import {Card,Field,Form,Header,value} from '../../components/ui'
import styles from './auth.module.css'
const safe=(s:unknown)=>typeof s==='string'&&s.startsWith('/')&&!s.startsWith('//')&&!s.includes('\\')&&!/^\/(login|signup|verify-email|reset-password)(\/|\?|$)/.test(s)?s:'/'
export function AuthPage({mode}:{mode:'login'|'signup'|'reset'}){
  const {user}=useAuth(),location=useLocation(),navigate=useNavigate(),[sent,setSent]=useState(false)
  const from=safe(location.state?.from)
  if(user&&mode!=='reset')return <Navigate to={user.emailVerified?from:'/verify-email'} state={{from}} replace/>
  const title=mode==='login'?'ログイン':mode==='signup'?'新規登録':'パスワード再設定'
  return <div className={styles.center}><div className={styles.logo}>▣ DevPath</div><p>就活を、自分のペースで。</p><Card><Header title={title}/><Form label={mode==='reset'?'再設定メールを送信':title} onSave={async f=>{
    const email=value(f,'email'),password=value(f,'password')
    if(mode==='reset'){await sendPasswordResetEmail(auth,email);setSent(true);return}
    if(mode==='signup'){
      if(password!==value(f,'confirm'))throw new Error('パスワードが一致しません')
      const credential=await createUserWithEmailAndPassword(auth,email,password)
      await sendEmailVerification(credential.user)
      navigate('/verify-email',{state:{from},replace:true})
    }else{const credential=await signInWithEmailAndPassword(auth,email,password);navigate(credential.user.emailVerified?from:'/verify-email',{state:{from},replace:true})}
  }}><Field label="メールアドレス"><input name="email" type="email" autoComplete="email" required/></Field>
  {mode!=='reset'&&<Field label="パスワード"><input name="password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} minLength={6} required/></Field>}
  {mode==='signup'&&<Field label="パスワード（確認）"><input name="confirm" type="password" autoComplete="new-password" minLength={6} required/></Field>}</Form>{sent&&<p role="status">該当アカウントがあればメールを送信しました。</p>}<div className={styles.links}>{mode==='login'?<><Link to="/signup" state={{from}}>新規登録</Link><Link to="/reset-password">パスワードを忘れた方</Link></>:<Link to="/login" state={{from}}>ログインに戻る</Link>}</div></Card></div>
}
export function VerifyEmail(){
  const {user}=useAuth(),navigate=useNavigate(),location=useLocation(),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  const from=safe(location.state?.from)
  if(!user)return <Navigate to="/login" state={{from}} replace/>
  if(user.emailVerified)return <Navigate to={from} replace/>
  const currentUser=user
  async function run(action:()=>Promise<void>){setBusy(true);setMessage('');try{await action()}catch(e){setMessage(e instanceof Error?e.message:'失敗しました')}finally{setBusy(false)}}
  async function refreshVerification(){await currentUser.reload();if(currentUser.emailVerified){await currentUser.getIdToken(true);navigate(from,{replace:true})}else setMessage('まだメール確認が完了していません')}
  return <div className={styles.center}><Card><h1>メールを確認してください</h1><p>{user.email} に送信したメール内のリンクを開いてください。</p><button disabled={busy} onClick={()=>void run(refreshVerification)}>確認完了・再読み込み</button><button disabled={busy} onClick={()=>void run(async()=>{await sendEmailVerification(user);setMessage('確認メールを再送しました')})}>メールを再送</button><button disabled={busy} onClick={()=>void run(async()=>{await signOut(auth);navigate('/login')})}>ログインに戻る</button><p role="status">{message}</p></Card></div>
}
