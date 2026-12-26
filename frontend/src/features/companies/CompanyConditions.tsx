import { useState } from 'react'
import { Card, Field, Form, Loading, Select } from '../../components/ui'
import { api } from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { optional } from '../../lib/formData'
import { today } from '../../lib/constants'

import { labels, conditionsKeys, conditionValue } from './companyConditionsModel'
import type { Conditions } from './companyConditionsModel'

const numeric = { baseMonthlyPay: 100000000, fixedOvertimePay: 100000000, fixedOvertimeMinutes: 10080, annualHolidays: 366 }
function ConditionFields({ data }: { data: Conditions | null }) {
  return <>{conditionsKeys.map(key => {
    const label = labels[key]
    if (key === 'vocationalEligible' || key === 'clientSite') return <Field key={key} label={label}>
      <Select name={key} defaultValue={data?.[key] ?? ''} empty="未確認" options={key === 'vocationalEligible' ? { yes: '応募可', no: '応募不可' } : { yes: 'あり', no: 'なし' }} />
    </Field>
    if (key in numeric) return <Field key={key} label={label}><input name={key} type="number" step="1" min="0" max={numeric[key as keyof typeof numeric]} defaultValue={data?.[key] ?? ''} /></Field>
    return <Field key={key} label={label}><input name={key} type={key === 'sourceUrl' ? 'url' : key === 'checkedOn' ? 'date' : 'text'}
      maxLength={key === 'sourceUrl' ? 2048 : key === 'location' ? 300 : 500} max={key === 'checkedOn' ? today() : undefined} defaultValue={data?.[key] ?? ''} /></Field>
  })}</>
}
export function CompanyConditions({ companyId }: { companyId: string }) {
  const resource = useResource<Conditions | null>('/companies/' + companyId + '/conditions')
  const [editing, setEditing] = useState(false)
  return <Card>
    <h2>採用条件・待遇</h2>
    {resource.data === undefined ? <Loading error={resource.error} retry={resource.refresh} /> : editing
      ? <Form onCancel={() => setEditing(false)} onSave={async form => {
        const payload = Object.fromEntries(conditionsKeys.map(key => {
          const val = optional(form, key)
          return [key, val !== null && key in numeric ? Number(val) : val]
        }))
        await api('/companies/' + companyId + '/conditions', 'PATCH', payload)
        setEditing(false)
        resource.refresh()
      }}><ConditionFields data={resource.data} /></Form>
      : <><dl>{conditionsKeys.map(key => <ConditionRow key={key} field={key} data={resource.data ?? null} />)}</dl>
        <button onClick={() => setEditing(true)}>採用条件を編集</button></>}
  </Card>
}
function ConditionRow({ field, data }: { field: keyof Conditions, data: Conditions | null }) {
  const value = conditionValue(field, data)
  return <><dt>{labels[field]}</dt><dd>{value}</dd></>
}
