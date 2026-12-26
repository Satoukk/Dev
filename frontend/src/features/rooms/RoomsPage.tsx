import { Link } from 'react-router-dom'
import { allCompanies } from '../../lib/api'
import { useLoad } from '../../hooks/useResource'
import { rooms } from '../../lib/constants'
import { Card, Character, Header, Loading } from '../../components/ui'
import type { Company } from '../../types/domain'
import styles from './rooms.module.css'

const visibleResidents = 4

function RoomCard({ id, label, companies }: {
  id: string
  label: string
  companies: Company[]
}) {
  const listUrl = '/companies?room=' + id
  const remaining = Math.max(0, companies.length - visibleResidents)

  return (
    <section className={styles.room} data-room={id} aria-label={label + 'のおへや'}>
      <header className={styles.roomHeader}>
        <div className={styles.roomTitle}>
          <h2>{label}</h2>
          <span className={styles.count}>{companies.length} 社</span>
        </div>
        <Link className={styles.listLink} to={listUrl} aria-label={label + 'の企業一覧'}>
          企業一覧 ›
        </Link>
      </header>
      <div className={styles.scene}>
        <img className={styles.artwork} src="/rooms/room-scenes.webp" alt="" aria-hidden="true" />
        <div className={styles.residents}>
          {companies.length === 0 ? (
            <p className={styles.empty}>まだ企業がいません</p>
          ) : companies.slice(0, visibleResidents).map(company => (
            <Link key={company.id} className={styles.resident}
              to={'/companies/' + encodeURIComponent(company.id)}
              aria-label={company.name + 'の企業詳細'} title={company.name}>
              <Character id={company.characterId} size={56} />
              <span className={styles.residentName}>{company.name}</span>
            </Link>
          ))}
        </div>
      </div>
      {remaining > 0 && (
        <Link className={styles.more} to={listUrl}>ほか{remaining}社を表示 ›</Link>
      )}
    </section>
  )
}

export function RoomsPage() {
  const resource = useLoad(allCompanies)
  const companies = resource.data

  return (
    <>
      <Header title="おへや" />
      <p className={styles.intro}>企業を4つのおへやに分けて整理しよう。キャラクターを選ぶと企業詳細を開けます。</p>
      {companies ? (
        <>
          <div className={styles.roomGrid}>
            {Object.entries(rooms).map(([id, label]) => (
              <RoomCard key={id} id={id} label={label}
                companies={companies.filter(company => company.roomCode === id)} />
            ))}
          </div>
          <Card>
            <Link to="/companies?room=unassigned">未所属の企業 ({companies.filter(company => !company.roomCode).length} 社) ›</Link>
          </Card>
          <p>おへやの移動は企業編集から行えます。</p>
        </>
      ) : <Loading error={resource.error} retry={resource.refresh} />}
    </>
  )
}
