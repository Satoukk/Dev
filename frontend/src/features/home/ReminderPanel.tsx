import { Link } from 'react-router-dom'
import { Card, Loading } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { today } from '../../lib/constants'
import type { Schedule, Task } from '../../types/domain'
import styles from './home.module.css'

interface Reminders { enabled: boolean, tasks: Task[], schedules: Schedule[] }
export function ReminderPanel() {
  const resource = useResource<Reminders>('/reminders')
  if (resource.error) return <Loading error={resource.error} retry={resource.refresh} />
  if (!resource.data?.enabled || (!resource.data.tasks.length && !resource.data.schedules.length)) return null
  const entries = [
    ...resource.data.tasks.map(task => ({ key: 'task-' + task.id, name: task.title, date: task.dueOn ?? '', link: '/tasks' })),
    ...resource.data.schedules.map(schedule => ({ key: 'schedule-' + schedule.id, name: schedule.title, date: schedule.scheduledOn, link: '/calendar?date=' + schedule.scheduledOn + '&schedule=' + encodeURIComponent(schedule.id) })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  return <Card><div className={styles.heading}><h2>締切・面接のお知らせ</h2><Link to="/settings">通知設定</Link></div>
    {entries.map(item => <Link key={item.key} to={item.link} className={styles.line}>
      <small>{item.date}</small><strong>{item.name}</strong>
      <span className={styles.deadline}>{item.date < today() ? '期限超過' : item.date === today() ? '今日' : '期限間近'}</span>
    </Link>)}
  </Card>
}
