import { useNavigate, useParams } from 'react-router-dom'
import { Card, Header, Loading } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { api } from '../../lib/api'
import type { Application, Company } from '../../types/domain'
import { ApplicationForm } from './ApplicationForm'
import styles from './applications.module.css'

export function ApplicationNew() {
  const { id } = useParams()
  const navigate = useNavigate()
  const company = useResource<Company>('/companies/' + id)

  async function handleSave(data: Record<string, unknown>) {
    const application = await api<Application>('/companies/' + id + '/applications', 'POST', data)
    navigate('/applications/' + application.id)
  }

  if (!company.data) return <Loading error={company.error} retry={company.refresh} />

  return (
    <>
      <Header title="応募登録" back={'/companies/' + id} />
      <div className={styles.newForm}>
        <Card>
          <p>{company.data.name}</p>
          <ApplicationForm onSave={handleSave} />
        </Card>
      </div>
    </>
  )
}
