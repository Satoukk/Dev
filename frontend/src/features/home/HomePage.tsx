import { useState } from 'react'
import { Link } from 'react-router-dom'
import { allCompanies } from '../../lib/api'
import { useLoad, useResource } from '../../hooks/useResource'
import { events, statuses, today, shiftDate } from '../../lib/constants'
import type { Schedule, Profile, Company } from '../../types/domain'
import { Card, Character, Empty, Header, Loading } from '../../components/ui'
import styles from './home.module.css'
import { PendingResultReminder } from './PendingResultReminder'

function Buddy({ interviewNear }: { interviewNear?: boolean }) {
  const [message, setMessage] = useState(0)
  const words = [
    interviewNear ? '面接が近いね。深呼吸して、いつもの自分で。' : '今日も、自分のペースで進もう。',
    '小さな一歩も、ちゃんと前進だよ。',
    '休むことも大切。ここでひとやすみ。',
  ]

  return (
    <Card>
      <button className={styles.buddy} onClick={() => setMessage(value => (value + 1) % words.length)}
        aria-label="相棒のメッセージを変更">
        <Character id="chick" size={76} />
        <span>{words[message]}<small>タップして話しかける</small></span>
      </button>
    </Card>
  )
}

function CompanyStats({ companies }: { companies: Company[] }) {
  const inProgress = companies.filter(company => company.latestApplication?.status === 'in_progress').length
  const offered = companies.filter(company => company.latestApplication?.status === 'offered').length

  return (
    <div className={styles.stats}>
      <Link className={styles.totalStat} to="/companies"><small>登録企業</small><strong>{companies.length} 社</strong></Link>
      <Link to="/companies?status=in_progress"><small>選考中</small><strong>{inProgress} 社</strong></Link>
      <Link to="/companies?status=offered"><small>内定</small><strong>{offered} 社</strong></Link>
    </div>
  )
}

function UpcomingSchedules({ schedules }: { schedules: Schedule[] }) {
  if (!schedules.length) return <Empty>直近の予定はありません。</Empty>
  return (
    <>
      {schedules.slice(0, 5).map(schedule => (
        <Link to="/calendar" className={styles.line} key={schedule.id}>
          <small>{schedule.scheduledOn.slice(5)} {schedule.startTime ?? '終日'}</small>
          <strong>{schedule.title}</strong>
          <span>{events[schedule.eventType]}</span>
        </Link>
      ))}
    </>
  )
}

function ApplicationOverview({ companies }: { companies: Company[] }) {
  const appliedCompanies = companies.filter(company => company.latestApplication)
  if (!appliedCompanies.length) return <Empty>まず企業を登録しましょう。</Empty>
  return (
    <>
      {appliedCompanies.slice(0, 5).map(company => (
        <Link className={styles.line} key={company.id} to={'/applications/' + company.latestApplication!.id}>
          <Character id={company.characterId} size={36} />
          <strong>{company.name}</strong>
          <span>{statuses[company.latestApplication!.status]}</span>
        </Link>
      ))}
    </>
  )
}

export function HomePage() {
  const companies = useLoad(allCompanies)
  const schedules = useResource<Schedule[]>('/schedules?from=' + today() + '&to=' + shiftDate(today(), 30))
  const profile = useResource<Profile>('/users/me')
  const interviewNear = schedules.data?.some(schedule =>
    schedule.eventType === 'interview' && schedule.scheduledOn <= shiftDate(today(), 1),
  )

  return (
    <>
      <Header title={profile.data?.displayName ? 'こんにちは、' + profile.data.displayName + 'さん' : 'ホーム'} />
      <PendingResultReminder onSaved={companies.refresh} />
      <div className={styles.dashboardTop}>
        <div className={styles.buddyPanel}><Buddy interviewNear={interviewNear} /></div>
        <div className={styles.statsPanel}>
          {companies.data ? <CompanyStats companies={companies.data} /> : <Loading error={companies.error} retry={companies.refresh} />}
        </div>
      </div>
      <div className={styles.dashboardGrid}>
        <section className={styles.panel}>
          <div className={styles.heading}>
            <h2>直近の予定</h2>
            <Link to="/calendar">すべて見る ›</Link>
          </div>
          <Card>
            {schedules.data ? <UpcomingSchedules schedules={schedules.data} /> : <Loading error={schedules.error} retry={schedules.refresh} />}
          </Card>
        </section>
        <section className={styles.panel}>
          <div className={styles.heading}>
            <h2>選考状況</h2>
            <Link to="/companies">企業一覧 ›</Link>
          </div>
          <Card>
            {companies.data ? <ApplicationOverview companies={companies.data} /> : <Loading error={companies.error} retry={companies.refresh} />}
          </Card>
        </section>
      </div>
    </>
  )
}
