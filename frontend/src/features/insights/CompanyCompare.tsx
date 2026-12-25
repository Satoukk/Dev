import { useState, useCallback, useMemo } from 'react'
import { Header, Loading, Card, Empty } from '../../components/ui'
import { useLoad } from '../../hooks/useResource'
import { allCompanies, api } from '../../lib/api'
import { conditionLabel, conditionsKeys, conditionValue } from '../companies/companyConditionsModel'
import type { Company } from '../../types/domain'
import type { Conditions } from '../companies/companyConditionsModel'
import styles from './insights.module.css'

export function CompanyCompare() {
  const resource = useLoad(allCompanies)
  const [selected, setSelected] = useState<string[]>([])
  const companies = useMemo(() => resource.data?.filter(company => selected.includes(company.id)) ?? [], [resource.data, selected])
  return <>
    <Header title="企業比較" back="/companies" />
    <Card><h2>比較する企業（最大4社）</h2>
      {!resource.data ? <Loading error={resource.error} retry={resource.refresh} /> : <div className={styles.checks}>{resource.data.map(company =>
        <label key={company.id}><input type="checkbox" checked={selected.includes(company.id)} disabled={!selected.includes(company.id) && selected.length >= 4}
          onChange={event => setSelected(list => event.target.checked ? [...list, company.id] : list.filter(id => id !== company.id))} /> {company.name}</label>)}</div>}
    </Card>
    {companies.length ? <ComparisonTable key={companies.map(company => company.id).join('|')} companies={companies} /> : <Empty>比較する企業を選択してください。</Empty>}
  </>
}
function ComparisonTable({ companies }: { companies: Company[] }) {
  const loadConditions = useCallback(async () => Promise.all(companies.map(company => api<Conditions | null>('/companies/' + company.id + '/conditions'))), [companies])
  const data = useLoad(loadConditions)
  if (!data.data) return <Loading error={data.error} retry={data.refresh} />
  return <div className={styles.tableScroll}><Card><table className={styles.table}>
    <thead><tr><th scope="col">条件</th>{companies.map(company => <th scope="col" key={company.id}>{company.name}</th>)}</tr></thead>
    <tbody>{conditionsKeys.map(key => <tr key={key}><th scope="row">{conditionLabel(key)}</th>{companies.map((company, index) =>
      <td key={company.id}>{conditionValue(key, data.data?.[index])}</td>)}</tr>)}</tbody>
  </table></Card></div>
}
