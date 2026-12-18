import { useState } from 'react'
import type { ReactNode } from 'react'
import styles from './ui.module.css'

interface DeleteButtonProps {
  message: string
  action: () => Promise<unknown>
  children?: ReactNode
  disabled?: boolean
}

export function DeleteButton({ message, action, children = '削除する', disabled = false }: DeleteButtonProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    if (disabled || busy || !confirm(message)) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : '削除に失敗しました')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className={styles.danger} disabled={busy || disabled} onClick={handleDelete}>
        {busy ? '処理中…' : children}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
