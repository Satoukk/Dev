import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EmailAuthProvider, reauthenticateWithCredential, signOut, GoogleAuthProvider, linkWithPopup, reauthenticateWithPopup } from 'firebase/auth'
import { auth } from '../../lib/firebase'
import { api } from '../../lib/api'
import { optional, value } from '../../lib/formData'
import { useResource } from '../../hooks/useResource'
import type { Settings, Profile } from '../../types/domain'
import { Card, Field, Form, Header, Loading } from '../../components/ui'
import styles from './settings.module.css'
import { ExportPanel } from '../insights/ExportPanel'

function PreferencesForm({ profile, settings, onSave }: {
  profile: Profile
  settings: Settings
  onSave: (data: FormData) => Promise<void>
}) {
  return (
    <Form onSave={onSave}>
      <h2>アカウント</h2>
      <Field label="表示名">
        <input name="displayName" maxLength={50} defaultValue={profile.displayName ?? ''} />
      </Field>
      <Field label="卒業予定年">
        <input name="graduationYear" type="number" min={2000} max={2200} defaultValue={profile.graduationYear ?? ''} />
      </Field>
      <h2>アプリ設定</h2>
      <label><input type="checkbox" name="eventsEnabled" defaultChecked={settings.eventsEnabled} /> 感情イベント</label>
      <label><input type="checkbox" name="animationsEnabled" defaultChecked={settings.animationsEnabled} /> アニメーション</label>
      <label><input type="checkbox" name="remindersEnabled" defaultChecked={settings.remindersEnabled !== false} /> 締切・面接のお知らせ</label>
    </Form>
  )
}

function AccountDeletion({ onDelete, onCancel, google }: {
  google: boolean
  onDelete: (data: FormData) => Promise<void>
  onCancel: () => void
}) {
  return (
    <Card>
      <h2>アカウント削除</h2>
      <p>企業・応募・選考・予定などの全データが削除されます。この操作は元に戻せません。</p>
      <Form label="アカウントを削除する" onSave={onDelete}>
        {google ? <p>Googleアカウントで再認証します。</p> : <Field label="現在のパスワード">
          <input name="password" type="password" autoComplete="current-password" required />
        </Field>}
      </Form>
      <button onClick={onCancel}>キャンセル</button>
    </Card>
  )
}

export function SettingsPage() {
  const profile = useResource<Profile>('/users/me')
  const settings = useResource<Settings>('/settings')
  const navigate = useNavigate()
  const [notice, setNotice] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [linkBusy,setLinkBusy] = useState(false)
  const [googleLinked,setGoogleLinked] = useState(() => auth.currentUser?.providerData.some(provider=>provider.providerId==='google.com') ?? false)

  async function savePreferences(form: FormData) {
    setNotice('')
    const year = optional(form, 'graduationYear')
    await api('/users/me', 'PATCH', {
      displayName: optional(form, 'displayName'),
      graduationYear: year ? Number(year) : null,
    })

    try {
      await api('/settings', 'PATCH', {
        eventsEnabled: form.has('eventsEnabled'),
        animationsEnabled: form.has('animationsEnabled'),
        remindersEnabled: form.has('remindersEnabled'),
      })
    } catch {
      throw new Error('プロフィールは保存されましたが、演出設定の保存に失敗しました。もう一度保存してください。')
    }
    setNotice('保存しました')
  }

  async function handleLogout() {
    if (!confirm('ログアウトしますか？')) return
    try {
      await signOut(auth)
      navigate('/login')
    } catch {
      setNotice('ログアウトに失敗しました')
    }
  }

  async function handleDelete(form: FormData) {
    if (!confirm('本当にアカウントを削除しますか？')) return
    const user = auth.currentUser
    if (!user?.email) throw new Error('再ログインしてください')
    if (googleLinked) await reauthenticateWithPopup(user,new GoogleAuthProvider())
    else await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, value(form, 'password')))
    await user.getIdToken(true)
    const result = await api<{ status: string } | undefined>('/users/me', 'DELETE')
    await signOut(auth)
    navigate('/login', { replace: true, state: {
      deletion: result ? '削除を受け付けました。処理完了まで時間がかかる場合があります。' : 'アカウントを削除しました。',
    } })
  }

  async function linkGoogle() {
    const user=auth.currentUser
    if(!user) return
    setLinkBusy(true)
    setNotice('')
    try {
      await linkWithPopup(user,new GoogleAuthProvider())
      setGoogleLinked(true)
      setNotice('Googleアカウントを連携しました')
    } catch { setNotice('Googleアカウントを連携できませんでした。他のアカウントに登録済みでないか確認してください。') }
    finally { setLinkBusy(false) }
  }

  if (!profile.data || !settings.data) {
    return <Loading error={profile.error ?? settings.error} retry={() => { profile.refresh(); settings.refresh() }} />
  }

  return (
    <>
      <Header title="設定" back="/" />
      <div className={styles.workspace}>
        <Card>
          <PreferencesForm profile={profile.data} settings={settings.data} onSave={savePreferences} />
          <p role="status">{notice}</p>
        </Card>
        <div className={styles.accountActions}>
          <Card>
            <h2>アカウント操作</h2>
            <div className={styles.buttons}>
              <button onClick={handleLogout}>ログアウト</button>
              {!googleLinked && <button disabled={linkBusy} onClick={linkGoogle}>Googleアカウントを連携</button>}
              {googleLinked && <span>Google連携済み</span>}
              <button onClick={() => setDeleting(true)}>アカウント削除</button>
            </div>
          </Card>
          <ExportPanel />
          {deleting && <AccountDeletion google={googleLinked} onDelete={handleDelete} onCancel={() => setDeleting(false)} />}
        </div>
      </div>
    </>
  )
}
