import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { auth } from '../../lib/firebase'
import { value } from '../../lib/formData'
import { useAuth } from './authContext'
import { safePath } from './safePath'
import { Card, Field, Form, Header } from '../../components/ui'
import styles from './auth.module.css'

export function AuthPage({ mode }: { mode: 'login' | 'signup' | 'reset' }) {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [sent, setSent] = useState(false)
  const [googleBusy,setGoogleBusy] = useState(false)
  const [googleError,setGoogleError] = useState('')
  const from = safePath(location.state?.from)

  if (user && mode !== 'reset') {
    return <Navigate to={user.emailVerified ? from : '/verify-email'} state={{ from }} replace />
  }

  const title = mode === 'login' ? 'ログイン' : mode === 'signup' ? '新規登録' : 'パスワード再設定'

  async function handleSave(form: FormData) {
    const email = value(form, 'email')
    const password = value(form, 'password')

    if (mode === 'reset') {
      await sendPasswordResetEmail(auth, email)
      setSent(true)
      return
    }

    if (mode === 'signup') {
      if (password !== value(form, 'confirm')) throw new Error('パスワードが一致しません')
      const credential = await createUserWithEmailAndPassword(auth, email, password)
      await sendEmailVerification(credential.user)
      navigate('/verify-email', { state: { from }, replace: true })
    } else {
      const credential = await signInWithEmailAndPassword(auth, email, password)
      navigate(credential.user.emailVerified ? from : '/verify-email', { state: { from }, replace: true })
    }
  }

  async function handleGoogle() {
    setGoogleError('')
    setGoogleBusy(true)
    try {
      const credential = await signInWithPopup(auth,new GoogleAuthProvider())
      navigate(credential.user.emailVerified ? from : '/verify-email', { state:{from}, replace:true })
    } catch {
      setGoogleError('Googleログインできませんでした。既存のメールアカウントがある場合はそちらでログインし、設定からGoogleアカウントを連携してください。')
    } finally { setGoogleBusy(false) }
  }

  return (
    <div className={styles.center}>
      <div className={styles.logo}>▣ DevPath</div>
      <p>就活を、自分のペースで。</p>
      <Card>
        <Header title={title} />
        <Form label={mode === 'reset' ? '再設定メールを送信' : title} onSave={handleSave}>
          <Field label="メールアドレス">
            <input name="email" type="email" autoComplete="email" required />
          </Field>
          {mode !== 'reset' && (
            <Field label="パスワード">
              <input name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={6} required />
            </Field>
          )}
          {mode === 'signup' && (
            <Field label="パスワード（確認）">
              <input name="confirm" type="password" autoComplete="new-password" minLength={6} required />
            </Field>
          )}
        </Form>
        {mode !== 'reset' && <button type="button" disabled={googleBusy} onClick={handleGoogle}>{googleBusy ? '処理中…' : 'Googleでログイン・登録'}</button>}
        {googleError && <p role="alert">{googleError}</p>}
        {sent && <p role="status">該当アカウントがあればメールを送信しました。</p>}
        <div className={styles.links}>
          {mode === 'login' ? (
            <>
              <Link to="/signup" state={{ from }}>新規登録</Link>
              <Link to="/reset-password">パスワードを忘れた方</Link>
            </>
          ) : <Link to="/login" state={{ from }}>ログインに戻る</Link>}
        </div>
      </Card>
    </div>
  )
}
