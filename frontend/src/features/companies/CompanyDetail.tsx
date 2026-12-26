import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Card, Character, DeleteButton, Empty, Header, Loading, Overlay } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { api } from '../../lib/api'
import { rooms, statuses } from '../../lib/constants'
import type { Application, Company, Settings } from '../../types/domain'
import { CompanyConditions } from './CompanyConditions'
import { CompanyResultCard } from './CompanyResultCard'
import { ResultNotice } from '../applications/ResultActions'
import { resultSavedMessage, savedEmotion } from '../applications/resultRules'
import type { ResultChange } from '../applications/resultRules'
import { saveQuickResult } from '../applications/resultApi'
import { loadEmotion } from '../applications/emotionApi'
import type { EmotionPresentation } from '../applications/emotionPresentation'
import styles from './companies.module.css'

function CompanyInformation({ company }: { company: Company }) {
  const validWebsite = company.websiteUrl && /^https?:\/\//i.test(company.websiteUrl)
  return (
    <Card>
      <div className={styles.hero}>
        <Character id={company.characterId} size={88} />
        <div>
          <h2>{company.name}</h2>
          <span className={styles.tag}>{company.roomCode ? rooms[company.roomCode] : '未所属'}</span>
        </div>
      </div>
      <dl>
        <dt>業界</dt><dd>{company.industry ?? '―'}</dd>
        <dt>職種</dt><dd>{company.jobType ?? '―'}</dd>
        <dt>企業URL</dt>
        <dd>
          {validWebsite ? (
            <a href={company.websiteUrl!} target="_blank" rel="noreferrer">{company.websiteUrl}</a>
          ) : '―'}
        </dd>
        <dt>メモ</dt><dd>{company.memo ?? '―'}</dd>
      </dl>
    </Card>
  )
}

function ApplicationHistory({ companyId, applications }: {
  companyId: string | undefined
  applications: ReturnType<typeof useResource<Application[]>>
}) {
  return (
    <Card>
      <div className={styles.paging}>
        <h2>応募履歴</h2>
        <Link to={'/companies/' + companyId + '/applications/new'}>＋ 応募を追加</Link>
      </div>
      {applications.data ? (
        applications.data.length ? applications.data.map(application => (
          <Link className={styles.row} key={application.id} to={'/applications/' + application.id}>
            <div>
              <strong>{application.applicationLabel}</strong>
              <small>{statuses[application.status]} · {application.elapsedDays}日</small>
            </div>
            ›
          </Link>
        )) : <Empty>応募履歴はありません。</Empty>
      ) : <Loading error={applications.error} retry={applications.refresh} />}
    </Card>
  )
}

export function CompanyDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const company = useResource<Company>('/companies/' + id)
  const applications = useResource<Application[]>('/companies/' + id + '/applications')
  const settings = useResource<Settings>('/settings')
  const [effect, setEffect] = useState<{ kind: 'eat' | 'fly'; message: string; animate: boolean } | EmotionPresentation | null>(null)
  const [selectedApplicationId, setSelectedApplicationId] = useState('')
  const [resultSaving, setResultSaving] = useState(false)
  const [resultMessage, setResultMessage] = useState('')

  async function saveResult(application: Application, change: ResultChange) {
    setResultSaving(true)
    setResultMessage('')
    try {
      const saved = await saveQuickResult(application, change)
      setResultMessage(resultSavedMessage(application, saved))
      company.refresh()
      applications.refresh()
      setEffect(await loadEmotion(savedEmotion(saved)))
    } finally {
      setResultSaving(false)
    }
  }

  async function handleDelete() {
    await api('/companies/' + id, 'DELETE')
    navigate('/companies')
  }

  if (!company.data) return <Loading error={company.error} retry={company.refresh} />

  return (
    <>
      <Header title="企業詳細" back="/companies" action={
        <Link to={'/companies/' + id + '/edit'}>編集 ✎</Link>
      } />
      <ResultNotice message={resultMessage} />
      <div className={styles.detailGrid}>
        <div className={styles.detailPanel}><CompanyInformation company={company.data} /></div>
        <div className={styles.detailPanel}>
          <CompanyResultCard
            companyId={company.data.id}
            applications={applications}
            selectedId={selectedApplicationId}
            onSelect={setSelectedApplicationId}
            saving={resultSaving}
            onSave={saveResult}
          />
        </div>
        <div className={styles.detailPanel}><ApplicationHistory companyId={id} applications={applications} /></div>
        <div className={styles.detailPanel}>
          <Card>
            <h2>ひとやすみ</h2>
            <p>データを消さずに、気分転換。</p>
            <button onClick={() => setEffect({ kind: 'eat', message: 'ひとくち、リフレッシュ！', animate: settings.data?.animationsEnabled === true })}>食べる</button>{' '}
            <button onClick={() => setEffect({ kind: 'fly', message: '気持ちを軽く、飛んでいけ！', animate: settings.data?.animationsEnabled === true })}>飛ばす</button>
          </Card>
        </div>
      </div>
      <CompanyConditions companyId={company.data.id} />
      <DeleteButton
        message="この企業と関連する応募・選考・予定をすべて削除しますか？"
        action={handleDelete}
        disabled={resultSaving}
      >
        企業を削除
      </DeleteButton>
      {effect && (
        <Overlay
          message={effect.message}
          description={'description' in effect ? effect.description : undefined}
          character={company.data.characterId}
          kind={effect.kind}
          animate={effect.animate}
          onClose={() => setEffect(null)}
        />
      )}
    </>
  )
}
