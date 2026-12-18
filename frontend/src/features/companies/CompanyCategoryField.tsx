import { useState } from 'react'
import { Field } from '../../components/ui'
import { CATEGORY_MAX_LENGTH, OTHER_CATEGORY, companyCategories, initialCategory } from './companyCategories'
import type { CompanyCategory } from './companyCategories'
import styles from './companies.module.css'

interface CompanyCategoryFieldProps {
  name: CompanyCategory
  defaultValue?: string | null
}

export function CompanyCategoryField({ name, defaultValue }: CompanyCategoryFieldProps) {
  const { label, options } = companyCategories[name]
  const [selection, setSelection] = useState(() => initialCategory(name, defaultValue))

  return (
    <div className={styles.categoryField}>
      <Field label={label}>
        <select
          name={name}
          value={selection.choice}
          onChange={event => {
            const choice = event.target.value
            setSelection(previous => ({ ...previous, choice }))
          }}
        >
          <option value="">未選択</option>
          {options.map(option => <option key={option} value={option}>{option}</option>)}
          <option value={OTHER_CATEGORY}>その他</option>
        </select>
      </Field>
      {selection.choice === OTHER_CATEGORY && (
        <Field label={label + '（その他） *'}>
          <input
            name={name + 'Other'}
            value={selection.custom}
            onChange={event => {
              const custom = event.target.value
              setSelection(previous => ({ ...previous, custom }))
            }}
            placeholder={label + 'を入力'}
            required
            maxLength={CATEGORY_MAX_LENGTH}
          />
        </Field>
      )}
    </div>
  )
}
