import { useState } from 'react'
import { Card, Field, Header, Loading, Select } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { applicationTypes, results, statuses, today } from '../../lib/constants'
import type { Result, Status } from '../../types/domain'
import styles from './insights.module.css'
interface Analytics { companyCount: number, applications: { status: Status, count: number, companyCount: number }[], steps: { stepName: string, result: Result, count: number }[] }
export function AnalyticsPage() {
  const [from, setFrom] = useState(today().slice(0,4) + '-01-01')
  const [to, setTo] = useState(today())
  const [type, setType] = useState('')
  const valid = !!from && !!to && from <= to
  const resource = useResource<Analytics>(valid ? '/records/analytics?' + new URLSearchParams({ from,to,type }) : null)
  const data = resource.data
  const sum = (status?: Status) => data?.applications.filter(row => !status || row.status === status).reduce((total,row) => total + row.count, 0) ?? 0
  const total = sum()
  const closed = sum('offered') + sum('rejected')
  const rate = closed ? (sum('offered') / closed * 100).toFixed(1) + '%' : '—'
  const passed = data?.steps.filter(row => row.result === 'passed').reduce((n,row) => n+row.count,0) ?? 0
  const failed = data?.steps.filter(row => row.result === 'failed').reduce((n,row) => n+row.count,0) ?? 0
  return <>
    <Header title="就活分析" />
    <Card><div className={styles.controls}>
      <Field label="応募日（開始）"><input type="date" value={from} onChange={event=>setFrom(event.target.value)} /></Field>
      <Field label="応募日（終了）"><input type="date" value={to} onChange={event=>setTo(event.target.value)} /></Field>
      <Field label="応募区分"><Select name="type" value={type} onChange={setType} empty="すべて" options={applicationTypes} /></Field>
    </div>
    {!valid ? <p role="alert">有効な期間を指定してください。</p> : !data ? <Loading error={resource.error} retry={resource.refresh} /> : <>
      <div className={styles.metrics}>{Object.entries({
        '応募企業': data.companyCount + '社','応募件数':total + '件','選考中':sum('in_progress')+'件','内定':sum('offered')+'件',
        '内定率':rate,'選考通過率':passed+failed ? (passed/(passed+failed)*100).toFixed(1)+'%' : '—',
      }).map(([label,val]) => <div key={label} className={styles.metric}>{label}<strong>{val}</strong></div>)}</div>
      <p>内定率＝内定÷（内定＋不採用）。通過率＝通過÷（通過＋不合格）。結果待ち・辞退は分母に含めません。</p>
      <h2>応募状態別</h2>
      {Object.entries(statuses).map(([status,label]) => <div key={status}><p>{label}：{sum(status as Status)}件</p><div className={styles.bar} aria-hidden="true"><span style={{width:(total ? sum(status as Status)/total*100 : 0)+'%'}} /></div></div>)}
      <h2>選考名ごとの結果</h2>
      <p>入力した選考名が完全一致する記録を集計します。</p>
      <div className={styles.tableScroll}><table className={styles.table}><thead><tr><th>選考名</th><th>結果</th><th>件数</th></tr></thead>
        <tbody>{data.steps.map(row => <tr key={row.stepName+'|'+row.result}><td>{row.stepName}</td><td>{results[row.result]}</td><td>{row.count}</td></tr>)}</tbody></table></div>
    </>}
    </Card>
  </>
}
