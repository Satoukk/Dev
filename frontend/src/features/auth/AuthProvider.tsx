import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { onIdTokenChanged, browserLocalPersistence, setPersistence, signOut } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { auth } from '../../lib/firebase'
import { api } from '../../lib/api'
import { AuthContext } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [version, setVersion] = useState(0)

  // Firebaseの認証状態とIDトークンの変更を監視する。
  useEffect(() => {
    let alive = true
    let unsubscribe: undefined | (() => void)

    setPersistence(auth, browserLocalPersistence).then(() => {
      if (!alive) return
      unsubscribe = onIdTokenChanged(auth, currentUser => {
        setUser(currentUser)
        setLoading(false)
        setReady(false)
        setVersion(value => value + 1)
      })
    }).catch(() => {
      if (alive) {
        setError('認証の初期化に失敗しました')
        setLoading(false)
      }
    })

    return () => {
      alive = false
      unsubscribe?.()
    }
  }, [])

  // 認証後、D1にユーザー情報と初期設定が存在することを保証する。
  useEffect(() => {
    if (!user) return
    let alive = true

    api('/users/me/initialize', 'POST').then(() => {
      if (alive) {
        setReady(true)
        setError('')
      }
    }, err => {
      if (alive) {
        setReady(false)
        setError(err.message)
        if (err.code === 'ACCOUNT_DELETING') void signOut(auth)
      }
    })

    return () => { alive = false }
  }, [user, version])

  return (
    <AuthContext.Provider value={{ user, loading, ready, error, retry: () => setVersion(value => value + 1) }}>
      {children}
    </AuthContext.Provider>
  )
}
