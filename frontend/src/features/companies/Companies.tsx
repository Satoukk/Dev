import { Link, useSearchParams } from 'react-router-dom'
import { Card, Empty, Header, Loading } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { rooms } from '../../lib/constants'
import type { Company, Page } from '../../types/domain'
import { CompanyRow } from './CompanyRow'
import styles from './companies.module.css'

const PAGE_SIZE = 20
const ROOM_FILTERS = { '': 'すべて', ...rooms, unassigned: '未所属' }

export function Companies() {
  const [params, setParams] = useSearchParams()
  const search = params.get('search') ?? ''
  const room = params.get('room') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const query = new URLSearchParams({
    search, room, page: String(page), limit: String(PAGE_SIZE),
  })
  const { data, error, refresh } = useResource<Page<Company>>('/companies?' + query)

  function changeFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  return (
    <>
      <Header title="企業一覧" action={
        <Link className={styles.add} to="/companies/new">＋ 登録</Link>
      } />
      <input
        aria-label="企業名で検索"
        placeholder="企業名で検索"
        value={search}
        onChange={event => changeFilter('search', event.target.value)}
      />
      <div className={styles.filters}>
        {Object.entries(ROOM_FILTERS).map(([key, label]) => (
          <button
            key={key}
            className={room === key ? styles.selected : ''}
            onClick={() => changeFilter('room', key)}
          >
            {label}
          </button>
        ))}
      </div>
      {data ? (
        <>
          <p className={styles.meta}>{data.total} 社</p>
          <Card>
            {data.items.length ? data.items.map(company => (
              <CompanyRow key={company.id} company={company} />
            )) : <Empty>企業がありません。登録してみましょう。</Empty>}
          </Card>
          <div className={styles.paging}>
            <button disabled={page <= 1} onClick={() => changeFilter('page', String(page - 1))}>
              前へ
            </button>
            <span>{page} / {Math.max(1, Math.ceil(data.total / PAGE_SIZE))}</span>
            <button
              disabled={page * PAGE_SIZE >= data.total}
              onClick={() => changeFilter('page', String(page + 1))}
            >
              次へ
            </button>
          </div>
        </>
      ) : <Loading error={error} retry={refresh} />}
    </>
  )
}
