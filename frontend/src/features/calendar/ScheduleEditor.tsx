import { useState } from 'react'
import { DeleteButton, Field, Form, Header, Loading, Select } from '../../components/ui'
import { optional, value } from '../../lib/formData'
import { useLoad, useResource } from '../../hooks/useResource'
import { allCompanies } from '../../lib/api'
import { events } from '../../lib/constants'
import type { Application, Schedule } from '../../types/domain'
import styles from './calendar.module.css'
import { googleCalendarUrl } from './calendarExport'
import { InterviewLink } from './InterviewLink'

interface ScheduleEditorProps {
  schedule?: Schedule
  day: string
  onSave: (data: unknown) => Promise<void>
  onClose: () => void
  onDelete: () => Promise<void>
}

export function ScheduleEditor({ schedule, day, onSave, onClose, onDelete }: ScheduleEditorProps) {
  const companies = useLoad(allCompanies)
  const [companyId, setCompanyId] = useState(schedule?.companyId ?? '')
  const [applicationId, setApplicationId] = useState(schedule?.applicationId ?? '')
  const applications = useResource<Application[]>(companyId ? '/companies/' + companyId + '/applications' : null)

  function changeCompany(id: string) {
    setCompanyId(id)
    setApplicationId('')
  }

  async function handleSave(form: FormData) {
    await onSave({
      title: value(form, 'title'),
      eventType: value(form, 'eventType'),
      scheduledOn: value(form, 'scheduledOn'),
      startTime: optional(form, 'startTime'),
      endTime: optional(form, 'endTime'),
      memo: optional(form, 'memo'),
      companyId: companyId || null,
      applicationId: applicationId || null,
      completed: form.has('completed'),
    })
  }

  return (
    <div className={styles.backdrop}>
      <section className={styles.modal} role="dialog" aria-modal="true" aria-label={schedule ? '予定編集' : '予定登録'}>
        <Header title={schedule ? '予定編集' : '予定登録'} action={<button onClick={onClose}>閉じる</button>} />
        {!companies.data ? <Loading error={companies.error} retry={companies.refresh} /> : (
          <Form label={schedule ? '保存する' : '登録する'} onSave={handleSave}>
            <Field label="タイトル *">
              <input name="title" required maxLength={200} defaultValue={schedule?.title} />
            </Field>
            <Field label="予定区分">
              <Select name="eventType" options={events} defaultValue={schedule?.eventType ?? 'interview'} />
            </Field>
            <Field label="日付 *">
              <input type="date" name="scheduledOn" required defaultValue={schedule?.scheduledOn ?? day} />
            </Field>
            <div className={styles.times}>
              <Field label="開始時刻">
                <input name="startTime" type="time" defaultValue={schedule?.startTime ?? ''} />
              </Field>
              <Field label="終了時刻">
                <input name="endTime" type="time" defaultValue={schedule?.endTime ?? ''} />
              </Field>
            </div>
            <Field label="企業">
              <Select name="companyId" empty="関連なし" value={companyId} onChange={changeCompany}
                options={Object.fromEntries(companies.data.map(company => [company.id, company.name]))} />
            </Field>
            {companyId && (!applications.data ? (
              <Loading error={applications.error} retry={applications.refresh} />
            ) : (
              <Field label="応募">
                <Select name="applicationId" empty="関連なし" value={applicationId} onChange={setApplicationId}
                  options={Object.fromEntries(applications.data.map(application => [application.id, application.applicationLabel]))} />
              </Field>
            ))}
            <label><input type="checkbox" name="completed" defaultChecked={!!schedule?.completedAt} /> 完了（通知対象から外す）</label>
            <Field label="メモ">
              <textarea name="memo" maxLength={2000} defaultValue={schedule?.memo ?? ''} />
            </Field>
          </Form>
        )}
        {schedule && <p><a href={googleCalendarUrl(schedule)} target="_blank" rel="noreferrer">Googleカレンダーに追加 ›</a>
          {schedule.startTime && !schedule.endTime && <small>（終了時刻未設定の場合は1時間として追加）</small>}</p>}
        {schedule && <InterviewLink schedule={schedule} />}
        {schedule && <DeleteButton action={onDelete} message="この予定を削除しますか？">予定を削除</DeleteButton>}
      </section>
    </div>
  )
}
