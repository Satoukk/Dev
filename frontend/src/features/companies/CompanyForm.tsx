import { useState } from 'react'
import { Character, Field, Form, Select } from '../../components/ui'
import { optional, value } from '../../lib/formData'
import { applicationTypes, characters, rooms, today } from '../../lib/constants'
import type { Company } from '../../types/domain'
import { CompanyCategoryField } from './CompanyCategoryField'
import { readCompanyCategory } from './companyCategories'
import styles from './companies.module.css'

interface CompanyFormProps {
  company?: Company
  onSave: (data: unknown) => Promise<void>
}

function CharacterPicker({ selected, onChange }: {
  selected: string
  onChange: (id: string) => void
}) {
  return (
    <div>
      <strong>キャラクター *</strong>
      <div className={styles.characters}>
        {Object.entries(characters).map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={selected === id}
            className={selected === id ? styles.selected : ''}
            onClick={() => onChange(id)}
          >
            <Character id={id} />
            <small>{name}</small>
          </button>
        ))}
      </div>
    </div>
  )
}

export function CompanyForm({ company, onSave }: CompanyFormProps) {
  const [characterId, setCharacterId] = useState(company?.characterId ?? 'chick')
  const [appliedOn, setAppliedOn] = useState('')

  async function handleSave(form: FormData) {
    const data = {
      name: value(form, 'name'),
      characterId,
      roomCode: optional(form, 'roomCode'),
      websiteUrl: optional(form, 'websiteUrl'),
      industry: readCompanyCategory(form, 'industry'),
      jobType: readCompanyCategory(form, 'jobType'),
      memo: optional(form, 'memo'),
      ...(!company && appliedOn ? {
        initialApplication: {
          applicationLabel: value(form, 'applicationLabel'),
          applicationType: value(form, 'applicationType'),
          appliedOn,
        },
      } : {}),
    }
    await onSave(data)
  }

  return (
    <Form label={company ? '保存する' : '登録する'} onSave={handleSave}>
      <Field label="企業名 *">
        <input name="name" required maxLength={200} defaultValue={company?.name} />
      </Field>
      <CharacterPicker selected={characterId} onChange={setCharacterId} />
      <Field label="おへや">
        <Select name="roomCode" options={rooms} empty="未所属" defaultValue={company?.roomCode ?? ''} />
      </Field>
      <Field label="企業URL">
        <input name="websiteUrl" type="url" maxLength={2048} defaultValue={company?.websiteUrl ?? ''} />
      </Field>
      <CompanyCategoryField name="industry" defaultValue={company?.industry} />
      <CompanyCategoryField name="jobType" defaultValue={company?.jobType} />
      <Field label="メモ">
        <textarea name="memo" maxLength={2000} defaultValue={company?.memo ?? ''} />
      </Field>
      {!company && (
        <>
          <Field label="応募日（任意）">
            <input
              name="appliedOn"
              type="date"
              max={today()}
              value={appliedOn}
              onChange={event => setAppliedOn(event.target.value)}
            />
          </Field>
          {appliedOn && (
            <>
              <Field label="応募名 *">
                <input name="applicationLabel" required maxLength={100} />
              </Field>
              <Field label="応募区分">
                <Select name="applicationType" options={applicationTypes} />
              </Field>
            </>
          )}
        </>
      )}
    </Form>
  )
}
