import { Link } from 'react-router-dom'
import { Card, Empty, Field, Loading } from '../../components/ui'
import type { useResource } from '../../hooks/useResource'
import { applicationTypes, statuses } from '../../lib/constants'
import type { Application } from '../../types/domain'
import { OfferAction } from '../applications/OfferAction'
import { selectOfferTarget } from '../applications/offerRules'
import type { OfferChange } from '../applications/offerRules'
import styles from '../applications/offer.module.css'

interface CompanyOfferCardProps {
  companyId: string
  applications: ReturnType<typeof useResource<Application[]>>
  selectedId: string
  onSelect: (id: string) => void
  saving: boolean
  onSave: (application: Application, change: OfferChange) => Promise<void>
}

export function CompanyOfferCard({ companyId, applications, selectedId, onSelect, saving, onSave }: CompanyOfferCardProps) {
  if (!applications.data) {
    return <Card><h2>応募状態</h2><Loading error={applications.error} retry={applications.refresh} /></Card>
  }

  const latest = applications.data[0]
  const target = selectOfferTarget(applications.data, selectedId)

  if (!latest || !target) {
    return (
      <Card>
        <h2>応募状態</h2>
        <Empty>応募前です。内定を登録するには、先に応募を追加してください。</Empty>
        <Link to={'/companies/' + companyId + '/applications/new'}>＋ 応募を追加</Link>
      </Card>
    )
  }

  const isLatest = target.id === latest.id

  return (
    <Card>
      <h2>応募状態</h2>
      {applications.data.length > 1 && (
        <Field label="内定登録の対象応募">
          <select value={target.id} disabled={saving} onChange={event => onSelect(event.target.value)}>
            {applications.data.map(application => (
              <option key={application.id} value={application.id}>
                {application.id === latest.id ? '【最新】' : ''}{application.applicationLabel} / {applicationTypes[application.applicationType]} / {application.appliedOn} / {statuses[application.status]}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className={styles.target}>
        <small>{isLatest ? '最新の応募（企業一覧の表示対象）' : '過去の応募'}</small>
        <Link to={'/applications/' + target.id}><strong>{target.applicationLabel} ›</strong></Link>
        <small>{applicationTypes[target.applicationType]} · 応募日：{target.appliedOn}</small>
        <strong>{statuses[target.status]} · {target.elapsedDays}日</strong>
        <small>終了日：{target.endedOn ?? '―'}</small>
      </div>
      {!isLatest && <p>企業一覧は最新応募（{latest.applicationLabel}：{statuses[latest.status]}）の状態を表示します。</p>}
      <OfferAction key={target.id} application={target} onSave={change => onSave(target, change)} />
    </Card>
  )
}
