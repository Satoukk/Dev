import { Link, useNavigate } from 'react-router-dom'
import { Field, Form, Loading, Select } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { api } from '../../lib/api'
import { today } from '../../lib/constants'
import { value } from '../../lib/formData'
import type { Schedule, Step } from '../../types/domain'
import { useState } from 'react'

export function InterviewLink({ schedule }: { schedule: Schedule }) {
  const navigate = useNavigate()
  const eligible = schedule.eventType === 'interview' && !!schedule.applicationId && schedule.scheduledOn <= today() && !schedule.selectionStepId
  const steps = useResource<Step[]>(eligible ? '/applications/' + schedule.applicationId + '/steps' : null)
  const [selected, setSelected] = useState('')
  if (!schedule.applicationId) return schedule.eventType === 'interview' ? <p>応募を選択して予定を保存すると選考履歴と連携できます。</p> : null
  if (schedule.selectionStepId) return <p><Link to={'/applications/' + schedule.applicationId + '?step=' + schedule.selectionStepId}>連携済みの選考を開く ›</Link></p>
  if (!eligible) return <p><Link to={'/applications/' + schedule.applicationId}>関連する応募を開く ›</Link></p>
  if (!steps.data) return <Loading error={steps.error} retry={steps.refresh} />
  const matches = steps.data.filter(step => !step.scheduleId && step.performedOn === schedule.scheduledOn)
  return <section>
    <h2>実施済み面接の記録</h2>
    <p>面接実施後に選考履歴を登録・連携すると、結果待ちの確認ができるようになります。</p>
    <Form label="選考履歴と連携する" onSave={async form => {
      const step = await api<Step>('/schedules/' + schedule.id + '/selection', 'POST', {
        confirmed: form.has('confirmed'), stepId: selected || null, stepName: value(form, 'stepName'),
      })
      navigate('/applications/' + schedule.applicationId + '?step=' + step.id)
    }}>
      <Field label="連携先"><Select name="stepId" value={selected} onChange={setSelected}
        options={Object.fromEntries(matches.map(step => [step.id, step.stepName]))} empty="新しく選考記録を作成" /></Field>
      {!selected && <Field label="選考名 *"><input name="stepName" required maxLength={100} defaultValue={schedule.title.slice(0, 100)} /></Field>}
      <label><input type="checkbox" name="confirmed" required /> 面接を実施したことを確認しました</label>
    </Form>
  </section>
}
