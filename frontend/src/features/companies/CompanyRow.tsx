import { Link } from 'react-router-dom'
import { Character } from '../../components/ui'
import { rooms, statuses } from '../../lib/constants'
import type { Company } from '../../types/domain'
import styles from './companies.module.css'

export function CompanyRow({ company }: { company: Company }) {
  const room = company.roomCode ? rooms[company.roomCode] : '未所属'
  const status = company.latestApplication ? statuses[company.latestApplication.status] : '応募前'

  return (
    <Link to={'/companies/' + company.id} className={styles.row}>
      <Character id={company.characterId} />
      <div>
        <strong>{company.name}</strong>
        <small>{room} · {status}</small>
      </div>
      <span>›</span>
    </Link>
  )
}
