import { useState } from 'react'
import { Form } from '../../components/ui'
import { applicationTypes, statuses } from '../../lib/constants'
import type { Application } from '../../types/domain'
import { PassConfirmation } from './PassConfirmation'
import { resultLabels } from './resultRules'
import type { QuickResult, ResultChange } from './resultRules'
import styles from './resultActions.module.css'

interface ResultActionsProps {
  application: Application
  onSave: (change: ResultChange) => Promise<void>
}

export function ResultActions({ application, onSave }: ResultActionsProps) {
  const [action, setAction] = useState<QuickResult | null>(null)

  async function save(change: ResultChange) {
    await onSave(change)
    setAction(null)
  }

  if (action === 'passed') {
    return <PassConfirmation application={application} onSave={save} onCancel={() => setAction(null)} />
  }

  if (action === 'offered' || action === 'rejected') {
    const label = resultLabels[action]
    const correctionOnly = application.status !== 'in_progress'
    const nextStatus = action

    async function confirmResult(form: FormData) {
      await save({ kind: 'application', status: nextStatus, correction: correctionOnly || form.has('correction') })
    }

    return (
      <div className={styles.confirmation}>
        <h3>{label}への変更を確認</h3>
        <p><strong>{application.applicationLabel}</strong>（{applicationTypes[application.applicationType]}）</p>
        <p>応募日：{application.appliedOn}</p>
        <p>{statuses[application.status]} → {label}</p>
        <p>終了日は保存日（日本時間）になります。選考ステップの記録は変更しません。</p>
        <Form label={label + 'として保存'} onSave={confirmResult}>
          {correctionOnly ? (
            <small>終了済みの応募なので、記録の訂正として保存します（演出なし）。</small>
          ) : (
            <label><input name="correction" type="checkbox" /> 過去の記録の訂正（演出しない）</label>
          )}
          <button type="button" onClick={() => setAction(null)}>キャンセル</button>
        </Form>
      </div>
    )
  }

  return (
    <div className={styles.actions} role="group" aria-label="選考結果を登録">
      <button type="button" className={styles.passButton} onClick={() => setAction('passed')}>通過にする</button>
      <button type="button" className={styles.offerButton} disabled={application.status === 'offered'} onClick={() => setAction('offered')}>
        {application.status === 'offered' ? '内定済み' : '内定にする'}
      </button>
      <button type="button" className={styles.rejectButton} disabled={application.status === 'rejected'} onClick={() => setAction('rejected')}>
        {application.status === 'rejected' ? '不採用済み' : '不採用にする'}
      </button>
    </div>
  )
}

export function ResultNotice({ message }: { message: string }) {
  return message ? <p role="status" className={styles.saved}>{message}</p> : null
}
