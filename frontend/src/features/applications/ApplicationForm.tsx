import { Field, Form, Select } from '../../components/ui'
import { optional, value } from '../../lib/formData'
import { applicationTypes, statuses, today } from '../../lib/constants'
import type { Application } from '../../types/domain'

interface ApplicationFormProps {
  application?: Application
  onSave: (data: Record<string, unknown>) => Promise<void>
}

export function ApplicationForm({ application, onSave }: ApplicationFormProps) {
  async function handleSave(form: FormData) {
    await onSave({
      applicationLabel: value(form, 'applicationLabel'),
      applicationType: value(form, 'applicationType'),
      positionName: optional(form, 'positionName'),
      appliedOn: value(form, 'appliedOn'),
      memo: optional(form, 'memo'),
      ...(application ? {
        status: value(form, 'status'),
        correction: form.has('correction'),
      } : {}),
    })
  }

  return (
    <Form label={application ? '保存する' : '登録する'} onSave={handleSave}>
      <Field label="応募名 *">
        <input name="applicationLabel" required maxLength={100} defaultValue={application?.applicationLabel} />
      </Field>
      <Field label="応募区分">
        <Select name="applicationType" options={applicationTypes} defaultValue={application?.applicationType ?? 'main'} />
      </Field>
      <Field label="応募日 *">
        <input name="appliedOn" type="date" required max={today()} defaultValue={application?.appliedOn ?? today()} />
      </Field>
      <Field label="応募職種">
        <input name="positionName" maxLength={100} defaultValue={application?.positionName ?? ''} />
      </Field>
      {application && (
        <>
          <Field label="ステータス">
            <Select name="status" options={statuses} defaultValue={application.status} />
          </Field>
          <label><input name="correction" type="checkbox" /> 過去の記録の訂正（演出しない）</label>
        </>
      )}
      <Field label="メモ">
        <textarea name="memo" maxLength={2000} defaultValue={application?.memo ?? ''} />
      </Field>
    </Form>
  )
}
