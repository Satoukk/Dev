import { Card, Empty, Loading } from '../../components/ui'
import { results } from '../../lib/constants'
import type { Step } from '../../types/domain'
import styles from './applications.module.css'

interface SelectionStepListProps {
  steps?: Step[]
  error?: string
  retry: () => void
  onAdd: () => void
  onEdit: (step: Step) => void
}

function StepRow({ step, onEdit }: { step: Step; onEdit: () => void }) {
  const symbol = step.result === 'passed' ? '✓' : step.result === 'failed' ? '×' : '○'
  return (
    <div className={styles.step}>
      <span className={styles.dot} data-result={step.result}>{symbol}</span>
      <div>
        <strong>{step.stepName}</strong>
        <p>{results[step.result]} · {step.performedOn ?? '日付未設定'}</p>
        {step.resultOn && <p>結果：{step.resultOn}</p>}
        {step.questionsText && <p>質問：{step.questionsText}</p>}
        {step.answersText && <p>回答：{step.answersText}</p>}
        {step.memo && <p>メモ：{step.memo}</p>}
      </div>
      <button onClick={onEdit}>編集</button>
    </div>
  )
}

export function SelectionStepList({ steps, error, retry, onAdd, onEdit }: SelectionStepListProps) {
  return (
    <Card>
      <div className={styles.heading}>
        <h2>選考ステップ</h2>
        <button onClick={onAdd}>＋ 追加</button>
      </div>
      {steps ? (
        steps.length ? steps.map(step => (
          <StepRow key={step.id} step={step} onEdit={() => onEdit(step)} />
        )) : <Empty>選考ステップを追加してください。</Empty>
      ) : <Loading error={error} retry={retry} />}
    </Card>
  )
}
