import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Character, Field, Form, Loading, Overlay } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { api, ApiError } from '../../lib/api'
import { today } from '../../lib/constants'
import { loadEmotion } from '../applications/emotionApi'
import type { EmotionPresentation } from '../applications/emotionPresentation'
import type { EmotionSave, PendingResult, Step } from '../../types/domain'
import styles from './pendingResult.module.css'

type FinalResult = 'passed' | 'failed'

function ResultQuestion({ target, count, onSave, onDefer }: {
  target: PendingResult
  count: number
  onSave: (result: FinalResult, resultOn: string) => Promise<void>
  onDefer: () => void
}) {
  const [choice, setChoice] = useState<FinalResult | null>(null)

  return (
    <Card>
      <div className={styles.question}>
        <div className={styles.heading}>
          <h2>選考結果は出ましたか？</h2>
          <span className={styles.count}>{count}件</span>
        </div>
        <div className={styles.target}>
          <Character id={target.characterId} size={56} />
          <div>
            <Link to={'/applications/' + target.applicationId}><strong>{target.companyName}</strong></Link>
            <p>{target.applicationLabel} / {target.stepName}</p>
            <small>実施日：{target.performedOn}</small>
          </div>
        </div>
        {choice === null ? (
          <div className={styles.actions}>
            <button className={styles.pass} type="button" onClick={() => setChoice('passed')}>通過した</button>
            <button className={styles.fail} type="button" onClick={() => setChoice('failed')}>不合格だった</button>
            <button type="button" onClick={onDefer}>まだ結果待ち</button>
          </div>
        ) : (
          <Form label={choice === 'passed' ? '通過として保存' : '不合格として保存'}
            onCancel={() => setChoice(null)}
            onSave={form => onSave(choice, String(form.get('resultOn') ?? ''))}>
            <p>{choice === 'passed'
              ? 'この選考を通過にします。応募は選考中のままです。'
              : 'この選考を不合格にし、応募全体も不採用に変更します。'}</p>
            <Field label="結果判明日 *">
              <input name="resultOn" type="date" required min={target.performedOn} max={today()} defaultValue={today()} />
            </Field>
            <label><input name="confirm" type="checkbox" required /> 結果を確認しました</label>
          </Form>
        )}
      </div>
    </Card>
  )
}

export function PendingResultReminder({ onSaved }: { onSaved: () => void }) {
  const pending = useResource<PendingResult[]>('/applications/pending-results')
  const [deferredIds, setDeferredIds] = useState<string[]>([])
  const [notice, setNotice] = useState('')
  const [effect, setEffect] = useState<(EmotionPresentation & { character: string }) | null>(null)

  const remaining = pending.data?.filter(item => !deferredIds.includes(item.stepId)) ?? []
  const target = remaining[0]

  async function save(target: PendingResult, result: FinalResult, resultOn: string) {
    let saved: EmotionSave<Step>
    try {
      saved = await api<EmotionSave<Step>>('/steps/' + target.stepId, 'PATCH', {
        result, resultOn, onlyIfPending: true, expectedPerformedOn: target.performedOn,
      })
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 409)) {
        setNotice('選考情報が変更されたため、最新の情報を読み込みました。')
        pending.refresh()
        onSaved()
        return
      }
      throw err
    }

    if (saved.id !== target.stepId || saved.applicationId !== target.applicationId || saved.result !== result) {
      setNotice('最新の選考結果を読み込みました。応募詳細でご確認ください。')
      pending.refresh()
      onSaved()
      return
    }

    setNotice(target.companyName + 'の' + target.stepName + 'を' + (result === 'passed' ? '通過' : '不合格') + 'として保存しました。')
    const presentation = await loadEmotion(saved.emotionEvent)
    if (presentation) setEffect({ ...presentation, character: target.characterId })
    pending.refresh()
    onSaved()
  }

  return (
    <>
      {notice && <p role="status" className={styles.notice}>{notice}</p>}
      {pending.error ? (
        <Card><h2>選考結果の確認</h2><Loading error={pending.error} retry={pending.refresh} /></Card>
      ) : target && (
        <ResultQuestion key={target.stepId} target={target} count={remaining.length}
          onSave={(result, resultOn) => save(target, result, resultOn)}
          onDefer={() => setDeferredIds(ids => [...ids, target.stepId])} />
      )}
      {pending.data && pending.data.length > 0 && !target && (
        <p className={styles.deferred}>
          あとで結果を確認できます。 <button type="button" onClick={() => setDeferredIds([])}>再表示</button>
        </p>
      )}
      {effect && <Overlay {...effect} onClose={() => setEffect(null)} />}
    </>
  )
}
