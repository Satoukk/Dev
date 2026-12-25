import { useState } from 'react'
import { Character, Field, Form, Select } from '../../components/ui'
import { applicationTypes, characters, rooms, today } from '../../lib/constants'
import type { Company } from '../../types/domain'
import { CompanyCategoryField } from './CompanyCategoryField'
import { companyFormData } from './companyFormData'
import styles from './CompanyForm.module.css'

interface CompanyFormProps {
  company?: Company
  onSave: (data: unknown) => Promise<void>
  onCancel: () => void
  onChange: () => void
}

function CharacterPicker({ initial }: { initial: string }) {
  return (
    <fieldset className={styles.picker}>
      <legend>キャラクター *</legend>
      <div className={styles.characterGrid}>
        {Object.entries(characters).map(([id, name]) => (
          <label key={id} className={styles.characterOption}>
            <input type="radio" name="characterId" value={id} defaultChecked={initial === id} required />
            <Character id={id} />
            <span>{name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function RoomPicker({ initial }: { initial: string }) {
  return (
    <fieldset className={styles.picker}>
      <legend>おへや</legend>
      <div className={styles.roomGrid}>
        {Object.entries({ '': '未所属', ...rooms }).map(([id, name]) => (
          <label key={id} className={styles.roomOption}>
            <input type="radio" name="roomCode" value={id} defaultChecked={initial === id} />
            <span>{name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function CompanyForm({ company, onSave, onCancel, onChange }: CompanyFormProps) {
  const [appliedOn, setAppliedOn] = useState('')

  return (
    <Form
      className={styles.editorForm}
      label={company ? '変更を保存する' : '登録する'}
      onSave={form => onSave(companyFormData(form, !company))}
      onCancel={onCancel}
      onChange={onChange}
    >
      <fieldset className={styles.section + ' ' + styles.basicSection}>
        <legend>基本情報</legend>
        <div className={styles.fields}>
          <Field label="企業名 *">
            <input name="name" required maxLength={200} defaultValue={company?.name} placeholder="株式会社〇〇" />
          </Field>
          <Field label="企業URL">
            <input name="websiteUrl" type="url" maxLength={2048} defaultValue={company?.websiteUrl ?? ''} placeholder="https://example.com" />
          </Field>
        </div>
      </fieldset>

      <fieldset className={styles.section + ' ' + styles.classificationSection}>
        <legend>業界・職種</legend>
        <div className={styles.fields}>
          <CompanyCategoryField name="industry" defaultValue={company?.industry} />
          <CompanyCategoryField name="jobType" defaultValue={company?.jobType} />
        </div>
      </fieldset>

      <fieldset className={styles.section + ' ' + styles.appearanceSection}>
        <legend>キャラクター・おへや</legend>
        <div className={styles.presentation}>
          <CharacterPicker initial={company?.characterId ?? 'chick'} />
          <RoomPicker initial={company?.roomCode ?? ''} />
        </div>
      </fieldset>

      <fieldset className={styles.section + ' ' + styles.memoSection}>
        <legend>メモ</legend>
        <Field label="企業についてのメモ">
          <textarea className={styles.memo} name="memo" maxLength={2000} defaultValue={company?.memo ?? ''} placeholder="企業の特徴、気になった点など" />
        </Field>
      </fieldset>

      {!company && (
        <fieldset className={styles.section + ' ' + styles.applicationSection}>
          <legend>応募情報（任意）</legend>
          <div className={styles.fields}>
            <Field label="応募日">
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
          </div>
        </fieldset>
      )}
    </Form>
  )
}
