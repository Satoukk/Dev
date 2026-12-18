import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, Header, Loading } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { api } from '../../lib/api'
import type { Company } from '../../types/domain'
import { CompanyForm } from './CompanyForm'

function EditorContent({ company, onSave, onCancel }: {
  company?: Company
  onSave: (data: unknown) => Promise<void>
  onCancel: () => void
}) {
  const dirty = useRef(false)
  const [saving, setSaving] = useState(false)

  async function save(data: unknown) {
    setSaving(true)
    try {
      await onSave(data)
    } finally {
      setSaving(false)
    }
  }

  function cancel() {
    if (saving) return
    if (dirty.current && !window.confirm('変更を保存せずに戻りますか？')) return
    onCancel()
  }

  return (
    <>
      <Header
        title={company ? '企業編集' : '企業登録'}
        action={<button type="button" onClick={cancel} disabled={saving}>戻る</button>}
      />
      <Card>
        <CompanyForm
          company={company}
          onSave={save}
          onCancel={cancel}
          onChange={() => { dirty.current = true }}
        />
      </Card>
    </>
  )
}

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
    <EditorContent
      key={id ?? 'new'}
      company={company.data}
      onSave={handleSave}
      onCancel={() => navigate(id ? '/companies/' + id : '/companies')}
    />
  )
}
