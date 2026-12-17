import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { sendEmailVerification, signOut } from 'firebase/auth'
import { auth } from '../../lib/firebase'
import { Card } from '../../components/ui'
import { useAuth } from './authContext'
import { safePath } from './safePath'
import styles from './auth.module.css'

export function VerifyEmail() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const from = safePath(location.state?.from)

  if (!user) return <Navigate to="/login" state={{ from }} replace />
  if (user.emailVerified) return <Navigate to={from} replace />
  const currentUser = user

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '失敗しました')
    } finally {
      setBusy(false)
    }
  }

  async function refreshVerification() {
    await currentUser.reload()
    if (currentUser.emailVerified) {
      await currentUser.getIdToken(true)
      navigate(from, { replace: true })
    } else {
      setMessage('まだメール確認が完了していません')
    }
  }

  async function resendVerification() {
    await sendEmailVerification(currentUser)
    setMessage('確認メールを再送しました')
  }

  async function returnToLogin() {
    await signOut(auth)
    navigate('/login')
  }

  return (
    <div className={styles.center}>
      <Card>
        <h1>メールを確認してください</h1>
        <p>{user.email} に送信したメール内のリンクを開いてください。</p>
        <button disabled={busy} onClick={() => void run(refreshVerification)}>確認完了・再読み込み</button>
        <button disabled={busy} onClick={() => void run(resendVerification)}>メールを再送</button>
        <button disabled={busy} onClick={() => void run(returnToLogin)}>ログインに戻る</button>
        <p role="status">{message}</p>
      </Card>
    </div>
  )
}
