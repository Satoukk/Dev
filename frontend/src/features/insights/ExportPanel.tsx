import { useState } from 'react'
import { Card, Form, Field, Select } from '../../components/ui'
import { api } from '../../lib/api'
import { createCsv, csvColumns } from './csvExport'
const labels = { companies: '企業', applications: '応募', steps: '選考（質問・回答・メモを含む）', schedules: '予定', conditions: '採用条件', tasks: 'ToDo' }

export function ExportPanel() {
  const [kind, setKind] = useState('companies')
  return <Card><h2>データのCSV出力</h2><p>自分の登録データをダウンロードします。書類や面接メモなどの機微情報は共有先に注意してください。</p>
    <Form label="CSVをダウンロード" onSave={async () => {
      const data = await api<Record<string, Record<string, unknown>[]>>('/records/export')
      const csv = createCsv(csvColumns[kind], data[kind] ?? [])
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'devpath-' + kind + '.csv'
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }}><Field label="出力対象"><Select name="kind" options={labels} value={kind} onChange={setKind} /></Field></Form>
  </Card>
}
