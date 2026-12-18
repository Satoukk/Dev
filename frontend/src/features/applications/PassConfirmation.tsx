import { useState } from 'react'
import { Field, Form, Loading } from '../../components/ui'
import { today } from '../../lib/constants'
import { useResource } from '../../hooks/useResource'
import type { Application, Step } from '../../types/domain'
import { NEW_STEP, pendingSteps, selectPassTarget } from './resultRules'
import type { ResultChange } from './resultRules'
import styles from './resultActions.module.css'

interface PassConfirmationProps {
  application: Application
  onSave: (change: ResultChange) => Promise<void>
  onCancel: () => void
}

export function PassConfirmation({ application, onSave, onCancel }: PassConfirmationProps) {
  const steps = useResource<Step[]>('/applications/' + application.id + '/steps')
  const [selectedId, setSelectedId] = useState('')
  const correctionOnly = application.status !== 'in_progress'

  if (!steps.data) {
    return (
      <div className={styles.confirmation}>
        <h3>通過への変更を確認</h3>
        <Loading error={steps.error} retry={steps.refresh} />
        <button type="button" onClick={onCancel}>キャンセル</button>
      </div>
    )
  }

  const pending = pendingSteps(steps.data)
  const targetId = selectPassTarget(steps.data, selectedId)
  const target = pending.find(step => step.id === targetId)
  const isNew = targetId === NEW_STEP

  async function confirmPass(form: FormData) {
    await onSave({
      kind: 'step',
      stepId: target?.id ?? null,
      stepName: target?.stepName ?? String(form.get('stepName') ?? '').trim(),
      resultOn: String(form.get('resultOn') ?? ''),
      correction: correctionOnly || form.has('correction'),
    })
  }

  return (
    <div className={styles.confirmation}>
      <h3>通過への変更を確認</h3>
      <p>対象応募：<strong>{application.applicationLabel}</strong>（応募日：{application.appliedOn}）</p>
      <p>選考ステップの結果を通過にします。応募全体の状態・終了日は変更しません。</p>
      <Form label="通過として保存" onSave={confirmPass}>
        <Field label="対象選考">
          <select value={targetId} onChange={event => setSelectedId(event.target.value)}>
            {pending.map(step => (
              <option key={step.id} value={step.id}>{step.stepName}（{step.performedOn ?? '日付未設定'}・結果待ち）</option>
            ))}
            <option value={NEW_STEP}>新しい選考を登録して通過</option>
          </select>
        </Field>
        {!pending.length && <small>結果待ちの選考がないため、新しい選考を登録します。</small>}
        {isNew && (
          <Field label="選考名 *">
            <input name="stepName" required maxLength={100} placeholder="例：一次面接" />
          </Field>
        )}
        <Field label="結果判明日 *">
          <input key={targetId} name="resultOn" type="date" required max={today()} defaultValue={target?.resultOn ?? today()} />
        </Field>
        {correctionOnly ? (
          <small>終了済みの応募のため、記録の訂正として保存します（演出なし）。</small>
        ) : (
          <label><input name="correction" type="checkbox" /> 過去の記録の訂正（演出しない）</label>
        )}
        <button type="button" onClick={onCancel}>キャンセル</button>
      </Form>
    </div>
  )
}
