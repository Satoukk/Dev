import { useState } from 'react'
import { Form } from '../../components/ui'
import { applicationTypes, statuses } from '../../lib/constants'
import type { Application } from '../../types/domain'
import { offerChange } from './offerRules'
import type { OfferChange } from './offerRules'
import styles from './offer.module.css'

interface OfferActionProps {
  application: Application
  onSave: (change: OfferChange) => Promise<void>
}

export function OfferAction({ application, onSave }: OfferActionProps) {
  const [confirming, setConfirming] = useState(false)

  if (application.status === 'offered') {
    return <p className={styles.saved}>内定登録済み</p>
  }

  if (!confirming) {
    return (
      <button type="button" className={styles.offerButton} onClick={() => setConfirming(true)}>
        内定にする
      </button>
    )
  }

  const correctionOnly = application.status !== 'in_progress'
  async function confirmOffer(form: FormData) {
    await onSave(offerChange(correctionOnly || form.has('correction')))
    setConfirming(false)
  }

  return (
    <div className={styles.confirmation}>
      <h3>内定への変更を確認</h3>
      <p><strong>{application.applicationLabel}</strong>（{applicationTypes[application.applicationType]}）</p>
      <p>応募日：{application.appliedOn}</p>
      <p>{statuses[application.status]} → 内定</p>
      <p>終了日は保存日（日本時間）になります。</p>
      <Form label="内定として保存" onSave={confirmOffer}>
        {correctionOnly ? (
          <small>終了済みの応募なので、記録の訂正として保存します（演出なし）。</small>
        ) : (
          <label><input name="correction" type="checkbox" /> 過去の記録の訂正（演出しない）</label>
        )}
        <button type="button" onClick={() => setConfirming(false)}>キャンセル</button>
      </Form>
    </div>
  )
}

export function OfferNotice({ message }: { message: string }) {
  return message ? <p role="status" className={styles.saved}>{message}</p> : null
}
