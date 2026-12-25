import { Link } from 'react-router-dom'
import { results, statuses, today } from '../../lib/constants'
import type { Application, Step, Schedule } from '../../types/domain'
import styles from './applications.module.css'

export function ApplicationProgress({ application, steps, schedules }: { application: Application, steps?: Step[], schedules?: Schedule[] }) {
  if (!steps) return null
  const latest = steps.at(-1)
  const pending = steps.filter(step => step.result === 'pending')
  const next = schedules?.find(schedule => !schedule.selectionStepId)
  return <section aria-label="選考の進捗" className={styles.progress}>
    <h3>選考の進捗</h3>
    <ol className={styles.progressList}>
      {steps.map(step => <li key={step.id} data-result={step.result}>
        <span>{step.result === 'passed' ? '✓' : step.result === 'failed' ? '×' : '○'}</span>
        {step.stepName}<small>{results[step.result]}</small>
      </li>)}
      <li data-result={application.status === 'offered' ? 'passed' : application.status === 'rejected' ? 'failed' : 'pending'}>
        <span>{application.status === 'offered' ? '✓' : application.status === 'rejected' ? '×' : '○'}</span>{statuses[application.status]}
      </li>
    </ol>
    {application.status === 'in_progress' && <>
      <p>{pending.length ? `結果待ち：${pending.map(step => step.stepName).join('、')}` : latest ? `直近の選考：${latest.stepName}` : 'まだ選考記録がありません。'}</p>
      {next ? <Link to={'/calendar?date=' + next.scheduledOn + '&schedule=' + encodeURIComponent(next.id)}>次の予定：{next.scheduledOn} {next.title} ›</Link>
        : <Link to={'/calendar?date=' + today()}>次の予定を確認・登録 ›</Link>}
    </>}
  </section>
}
