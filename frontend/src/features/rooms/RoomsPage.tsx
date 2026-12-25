import { Link } from 'react-router-dom'
import { allCompanies } from '../../lib/api'
import { useLoad } from '../../hooks/useResource'
import { rooms } from '../../lib/constants'
import { Card, Character, Header, Loading } from '../../components/ui'
import type { Company } from '../../types/domain'
import styles from './rooms.module.css'

function RoomCard({ id, label, index, companies }: {
  id: string
  label: string
  index: number
  companies: Company[]
}) {
  return (
    <Link className={styles.room} data-room={index} to={'/companies?room=' + id}>
      <div>
        <h2>{label}</h2>
        <strong>{companies.length} 社</strong>
      </div>
      <div className={styles.characters}>
        {companies.slice(0, 4).map(company => <Character key={company.id} id={company.characterId} size={36} />)}
      </div>
      <span>›</span>
    </Link>
  )
}

export function RoomsPage() {
  const resource = useLoad(allCompanies)
  const companies = resource.data

  return (
    <>
      <Header title="おへや" />
      <p>企業を4つのおへやに分けて整理しよう。</p>
      {companies ? (
        <>
          <div className={styles.roomGrid}>
            {Object.entries(rooms).map(([id, label], index) => (
              <RoomCard key={id} id={id} label={label} index={index}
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
