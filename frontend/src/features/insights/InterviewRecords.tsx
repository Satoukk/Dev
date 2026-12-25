import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Header, Loading, Empty, Field, Select } from '../../components/ui'
import { useLoad, useResource } from '../../hooks/useResource'
import { allCompanies } from '../../lib/api'
import { results } from '../../lib/constants'
import type { Step } from '../../types/domain'
import styles from './insights.module.css'
interface Record extends Step { companyName: string, companyId: string, applicationLabel: string }
export function InterviewRecords() {
  const companies = useLoad(allCompanies)
  const [search, setSearch] = useState('')
  const [company, setCompany] = useState('')
  const records = useResource<Record[]>('/records/interviews?' + new URLSearchParams({ search, company }))
  return <>
    <Header title="面接記録・質問検索" />
    <Card><div className={styles.controls}>
      <Field label="質問・回答・反省点・選考名"><input value={search} maxLength={300} onChange={event => setSearch(event.target.value)} /></Field>
      <Field label="企業"><Select name="company" value={company} onChange={setCompany} empty="すべて" options={Object.fromEntries((companies.data ?? []).map(c => [c.id,c.name]))} /></Field>
    </div>
    {!records.data ? <Loading error={records.error} retry={records.refresh} /> : records.data.length ? records.data.map(record => <article key={record.id} className={styles.record}>
      <h2>{record.stepName}</h2><small>{record.companyName} / {record.applicationLabel} / {record.performedOn ?? '日付未設定'} / {results[record.result]}</small>
      {record.questionsText && <p>質問：{record.questionsText}</p>}
      {record.answersText && <p>回答：{record.answersText}</p>}
      {record.memo && <p>反省・メモ：{record.memo}</p>}
      <Link to={'/applications/' + record.applicationId + '?step=' + record.id}>元の選考記録を開く ›</Link>
    </article>) : <Empty>該当する選考記録はありません。</Empty>}
    </Card>
  </>
}
