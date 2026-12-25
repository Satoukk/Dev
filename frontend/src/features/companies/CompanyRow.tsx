import { Link } from 'react-router-dom'
import { Character } from '../../components/ui'
import { rooms, statuses } from '../../lib/constants'
import type { Company } from '../../types/domain'
import styles from './companies.module.css'

export function CompanyRow({ company }: { company: Company }) {
  const room = company.roomCode ? rooms[company.roomCode] : '未所属'
  const status = company.latestApplication ? statuses[company.latestApplication.status] : '応募前'

  return (
    <Link to={'/companies/' + company.id} className={styles.row + ' ' + styles.companyRow}>
      <div className={styles.companyIdentity}>
        <Character id={company.characterId} />
        <div>
          <strong>{company.name}</strong>
          <small className={styles.mobileMeta}>{room} · {status}</small>
        </div>
      </div>
      <span className={styles.desktopCategory}>{company.industry ?? '―'}</span>
      <span className={styles.desktopCategory}>{company.jobType ?? '―'}</span>
      <span className={styles.desktopCell}>{room}</span>
      <span className={styles.desktopCell}>
        <span className={styles.statusPill} data-status={company.latestApplication?.status ?? 'not_applied'}>{status}</span>
      </span>
      <span aria-hidden="true">›</span>
    </Link>
  )
}
