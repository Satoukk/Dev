import { Field, Form, Select } from '../../components/ui'
import { optional, value } from '../../lib/formData'
import { results } from '../../lib/constants'
import type { Step } from '../../types/domain'

interface StepEditorProps {
  step?: Step
  onSave: (data: Record<string, unknown>) => Promise<void>
}

export function StepEditor({ step, onSave }: StepEditorProps) {
  async function handleSave(form: FormData) {
    await onSave({
      stepName: value(form, 'stepName'),
      result: value(form, 'result'),
      performedOn: optional(form, 'performedOn'),
      resultOn: optional(form, 'resultOn'),
      questionsText: optional(form, 'questionsText'),
      answersText: optional(form, 'answersText'),
      memo: optional(form, 'memo'),
      correction: form.has('correction'),
    })
  }

  return (
    <Form label={step ? '保存する' : '登録する'} onSave={handleSave}>
      <Field label="選考名 *">
        <input name="stepName" required maxLength={100} defaultValue={step?.stepName} />
      </Field>
      <Field label="結果">
        <Select name="result" options={results} defaultValue={step?.result ?? 'pending'} />
      </Field>
      <Field label="実施日">
        <input name="performedOn" type="date" defaultValue={step?.performedOn ?? ''} />
      </Field>
      <Field label="結果判明日">
        <input name="resultOn" type="date" defaultValue={step?.resultOn ?? ''} />
      </Field>
      <Field label="質問内容">
        <textarea name="questionsText" maxLength={5000} defaultValue={step?.questionsText ?? ''} />
      </Field>
      <Field label="回答内容">
        <textarea name="answersText" maxLength={5000} defaultValue={step?.answersText ?? ''} />
      </Field>
      <Field label="メモ">
        <textarea name="memo" maxLength={2000} defaultValue={step?.memo ?? ''} />
      </Field>
      <label><input type="checkbox" name="correction" /> 過去の記録の訂正（演出しない）</label>
    </Form>
  )
}
