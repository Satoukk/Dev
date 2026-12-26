import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Card, DeleteButton, Header, Loading, Overlay } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { api } from '../../lib/api'
import { applicationTypes, statuses } from '../../lib/constants'
import type { Application, Company, EmotionSave, Step, Schedule } from '../../types/domain'
import { ApplicationForm } from './ApplicationForm'
import { ResultActions, ResultNotice } from './ResultActions'
import { applicationSavedMessage, resultSavedMessage, savedEmotion } from './resultRules'
import type { ResultChange } from './resultRules'
import { saveQuickResult } from './resultApi'
import { loadEmotion } from './emotionApi'
import type { EmotionPresentation } from './emotionPresentation'
import { SelectionStepList } from './SelectionStepList'
import { ApplicationProgress } from './ApplicationProgress'
import { StepEditor } from './StepEditor'
import styles from './applications.module.css'

function ApplicationInformation({ application, companyName }: {
  application: Application
  companyName?: string
}) {
  return (
    <>
      <p>{companyName}</p>
      <h2>{application.applicationLabel}</h2>
      <span className={styles.tag}>{statuses[application.status]}</span>{' '}
      <strong>{application.elapsedDays}日</strong>
      <dl>
        <dt>応募日</dt><dd>{application.appliedOn}</dd>
        <dt>終了日</dt><dd>{application.endedOn ?? '―'}</dd>
        <dt>区分</dt><dd>{applicationTypes[application.applicationType]}</dd>
        <dt>職種</dt><dd>{application.positionName ?? '―'}</dd>
        <dt>メモ</dt><dd>{application.memo ?? '―'}</dd>
      </dl>
    </>
  )
}

export function ApplicationDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const resource = useResource<Application>('/applications/' + id)
  const steps = useResource<Step[]>('/applications/' + id + '/steps')
  const schedules = useResource<Schedule[]>('/applications/' + id + '/schedules')
  const company = useResource<Company>(resource.data ? '/companies/' + resource.data.companyId : null)
  const [editing, setEditing] = useState(false)
  const [selectedStep, setSelectedStep] = useState<Step | 'new' | null>(null)
  const [effect, setEffect] = useState<EmotionPresentation | null>(null)
  const [resultMessage, setResultMessage] = useState('')
  const [resultSaving, setResultSaving] = useState(false)

  if (!resource.data) return <Loading error={resource.error} retry={resource.refresh} />
  const application = resource.data

  async function saveApplication(data: Record<string, unknown>) {
    setResultMessage('')
    const saved = await api<EmotionSave<Application>>('/applications/' + id, 'PATCH', data)
    setEditing(false)
    resource.refresh()
    if (saved.status !== application.status && (saved.status === 'offered' || saved.status === 'rejected')) {
      setResultMessage(applicationSavedMessage(saved))
    }
    setEffect(await loadEmotion(saved.emotionEvent))
  }

  async function saveResult(change: ResultChange) {
    setResultSaving(true)
    setResultMessage('')
    try {
      const saved = await saveQuickResult(application, change)
      setResultMessage(resultSavedMessage(application, saved))
      resource.refresh()
      if (saved.kind === 'step') steps.refresh()
      setEffect(await loadEmotion(savedEmotion(saved)))
    } finally {
      setResultSaving(false)
    }
  }

  async function saveStep(data: Record<string, unknown>) {
    if (!selectedStep) return
    const previous = selectedStep === 'new' ? 'pending' : selectedStep.result
    if (data.result === 'failed' && previous !== 'failed' && ['offered', 'withdrawn'].includes(application.status)) {
      if (!confirm('内定・辞退済みの応募を不採用に変更しますか？')) return
      data.confirmRejection = true
    }
    setResultMessage('')
    const saved = await api<EmotionSave<Step>>(
      selectedStep === 'new' ? '/applications/' + id + '/steps' : '/steps/' + selectedStep.id,
      selectedStep === 'new' ? 'POST' : 'PATCH',
      data,
    )
    setSelectedStep(null)
    steps.refresh()
    resource.refresh()
    setEffect(await loadEmotion(saved.emotionEvent))
  }

  async function deleteStep() {
    if (!selectedStep || selectedStep === 'new') return
    await api('/steps/' + selectedStep.id, 'DELETE')
    setSelectedStep(null)
    steps.refresh()
  }

  async function deleteApplication() {
    await api('/applications/' + id, 'DELETE')
    navigate('/companies/' + application.companyId)
  }

  return (
    <>
      <Header
        title="応募詳細"
        back={'/companies/' + application.companyId}
        action={<button disabled={resultSaving} onClick={() => setEditing(!editing)}>{editing ? '閉じる' : '編集 ✎'}</button>}
      />
      <ResultNotice message={resultMessage} />
      <div className={styles.detailGrid + (selectedStep ? ' ' + styles.editingGrid : '')}>
        <Card>
          <ApplicationInformation application={application} companyName={company.data?.name} />
          <ApplicationProgress application={application} steps={steps.data} schedules={schedules.data} />
          {editing ? (
            <ApplicationForm application={application} onSave={saveApplication} />
          ) : !selectedStep && (
            <ResultActions key={application.id} application={application} onSave={saveResult} />
          )}
        </Card>
        <SelectionStepList
          steps={steps.data}
          highlightId={params.get('step') ?? undefined}
          error={steps.error}
          retry={steps.refresh}
          disabled={resultSaving}
          onAdd={() => setSelectedStep('new')}
          onEdit={setSelectedStep}
        />
        {selectedStep && (
          <div className={styles.stepEditor}>
            <Card>
              <div className={styles.heading}>
                <h2>{selectedStep === 'new' ? '選考登録' : '選考編集'}</h2>
                <button onClick={() => setSelectedStep(null)}>閉じる</button>
              </div>
              <StepEditor
                key={selectedStep === 'new' ? 'new' : selectedStep.id}
                step={selectedStep === 'new' ? undefined : selectedStep}
                onSave={saveStep}
              />
              {selectedStep !== 'new' && (
                <DeleteButton message="選考記録を削除しますか？ 応募状態は変更されません。" action={deleteStep}>
                  選考を削除
                </DeleteButton>
              )}
            </Card>
          </div>
        )}
      </div>
      <DeleteButton message="この応募と選考記録を削除しますか？ 予定は残ります。" action={deleteApplication} disabled={resultSaving}>
        応募を削除
      </DeleteButton>
      <p><Link to={'/companies/' + application.companyId}>企業詳細へ</Link></p>
      {effect && (
        <Overlay
          message={effect.message}
          description={effect.description}
          kind={effect.kind}
          character={company.data?.characterId ?? 'chick'}
          animate={effect.animate}
          onClose={() => setEffect(null)}
        />
      )}
    </>
  )
}
