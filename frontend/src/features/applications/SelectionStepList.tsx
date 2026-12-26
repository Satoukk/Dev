import { Card, Empty, Loading } from '../../components/ui'
import { results } from '../../lib/constants'
import type { Step } from '../../types/domain'
import styles from './applications.module.css'

interface SelectionStepListProps {
  steps?: Step[]
  highlightId?: string
  error?: string
  retry: () => void
  disabled?: boolean
  onAdd: () => void
  onEdit: (step: Step) => void
}

function StepRow({ step, onEdit, disabled, highlighted }: { step: Step; onEdit: () => void; disabled: boolean; highlighted: boolean }) {
  const symbol = step.result === 'passed' ? '✓' : step.result === 'failed' ? '×' : '○'
  return (
    <div className={styles.step + (highlighted ? " " + styles.highlightStep : "")}>
      <span className={styles.dot} data-result={step.result}>{symbol}</span>
      <div>
        <strong>{step.stepName}</strong>
        <p>{results[step.result]} · {step.performedOn ?? '日付未設定'}</p>
        {step.resultOn && <p>結果：{step.resultOn}</p>}
        {step.questionsText && <p>質問：{step.questionsText}</p>}
        {step.answersText && <p>回答：{step.answersText}</p>}
        {step.memo && <p>メモ：{step.memo}</p>}
      </div>
      <button disabled={disabled} onClick={onEdit}>編集</button>
    </div>
  )
}

export function SelectionStepList({ steps, highlightId, error, retry, onAdd, onEdit, disabled = false }: SelectionStepListProps) {
  return (
    <Card>
      <div className={styles.heading}>
        <h2>選考ステップ</h2>
        <button disabled={disabled} onClick={onAdd}>＋ 追加</button>
      </div>
      {steps ? (
        steps.length ? steps.map(step => (
          <StepRow key={step.id} step={step} highlighted={step.id === highlightId} disabled={disabled} onEdit={() => onEdit(step)} />
        )) : <Empty>選考ステップを追加してください。</Empty>
      ) : <Loading error={error} retry={retry} />}
    </Card>
  )
}
