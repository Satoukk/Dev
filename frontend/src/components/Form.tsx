import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import styles from './ui.module.css'

interface FormProps {
  children: ReactNode
  onSave: (data: FormData) => Promise<unknown>
  label?: string
  className?: string
}

export function Form({ children, onSave, label = '保存する', className }: FormProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const data = new FormData(event.currentTarget)
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await onSave(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存できませんでした')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className={className ?? styles.form}>
      <fieldset disabled={busy} className={styles.fieldset}>
        {children}
        <button className={styles.primary} type="submit">{busy ? '処理中…' : label}</button>
      </fieldset>
      {error && <p role="alert" className={styles.notice}>{error}</p>}
    </form>
  )
}
