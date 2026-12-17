import { useNavigate, useParams } from 'react-router-dom'
import { Card, Header, Loading } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { api } from '../../lib/api'
import type { Company } from '../../types/domain'
import { CompanyForm } from './CompanyForm'

export function CompanyEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const company = useResource<Company>(id ? '/companies/' + id : null)

  async function handleSave(data: unknown) {
    const saved = await api<Company>(
      id ? '/companies/' + id : '/companies',
      id ? 'PATCH' : 'POST',
      data,
    )
    navigate('/companies/' + saved.id)
  }

  if (id && !company.data) {
    return <Loading error={company.error} retry={company.refresh} />
  }

  return (
    <>
      <Header title={id ? '企業編集' : '企業登録'} back={id ? '/companies/' + id : '/companies'} />
      <Card>
        <CompanyForm key={id ?? 'new'} company={company.data} onSave={handleSave} />
      </Card>
    </>
  )
}
