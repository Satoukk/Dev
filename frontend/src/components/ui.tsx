import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import styles from './ui.module.css'

export { Form } from './Form'
export { DeleteButton } from './DeleteButton'
export { Character, Overlay } from './Character'

export function Header({ title, back, action }: {
  title: string
  back?: string
  action?: ReactNode
}) {
  return (
    <div className={styles.heading}>
      {back && <Link to={back} aria-label="戻る">←</Link>}
      <h1>{title}</h1>
      {action}
    </div>
  )
}

export function Card({ children }: { children: ReactNode }) {
  return <section className={styles.card}>{children}</section>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      {children}
    </label>
  )
}

interface SelectProps {
  name: string
  options: Record<string, string>
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  empty?: string
}

export function Select({ name, options, value, defaultValue, onChange, empty }: SelectProps) {
  return (
    <select name={name} value={value} defaultValue={defaultValue}
      onChange={event => onChange?.(event.target.value)}>
      {empty !== undefined && <option value="">{empty}</option>}
      {Object.entries(options).map(([id, label]) => (
        <option key={id} value={id}>{label}</option>
      ))}
    </select>
  )
}

export function Loading({ error, retry }: { error?: string; retry?: () => void }) {
  if (error) {
    return (
      <div role="alert" className={styles.notice}>
        {error}
        {retry && <button onClick={retry}>再試行</button>}
      </div>
    )
  }
  return <p role="status" className={styles.muted}>読み込み中…</p>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className={styles.muted}>{children}</p>
}
