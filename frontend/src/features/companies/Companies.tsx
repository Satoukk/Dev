import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Card, Empty, Header, Loading } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { rooms, statuses } from '../../lib/constants'
import type { Company, Page } from '../../types/domain'
import { CompanyRow } from './CompanyRow'
import { changeCompanyListFilter, getCompanyListParams, PAGE_SIZE } from './companyListParams'
import styles from './companies.module.css'

const ROOM_FILTERS = { '': 'すべて', ...rooms, unassigned: '未所属' }
const STATUS_FILTERS = { '': 'すべて', in_progress: statuses.in_progress, offered: statuses.offered }

export function Companies() {
  const [params, setParams] = useSearchParams()
  const { search, room, status, page, query } = getCompanyListParams(params)
  const { data, error, refresh } = useResource<Page<Company>>('/companies?' + query)
  const hasFilters = Boolean(search.trim() || room || status)
  const lastPage = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : null

  // 応募状態の更新などで件数が減り、存在しないページになった場合は最後のページに戻す。
  useEffect(() => {
    if (lastPage !== null && page > lastPage) {
      setParams(changeCompanyListFilter(params, 'page', String(lastPage)), { replace: true })
    }
  }, [lastPage, page, params, setParams])

  function changeFilter(key: 'search' | 'room' | 'status' | 'page', value: string) {
    setParams(changeCompanyListFilter(params, key, value))
  }

  return (
    <>
      <Header title="企業一覧" action={
        <Link className={styles.add} to="/companies/new">＋ 登録</Link>
      } />
      <div className={styles.browser}>
        <section className={styles.searchPanel} aria-label="検索・絞り込み">
          <input
            aria-label="企業名で検索"
            placeholder="企業名で検索"
            value={search}
            onChange={event => changeFilter('search', event.target.value)}
          />
          <div className={styles.filterGroup} role="group" aria-label="応募状態">
            <span className={styles.filterLabel}>応募状態</span>
            <div className={styles.filters}>
              {Object.entries(STATUS_FILTERS).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={status === key}
                  className={status === key ? styles.selected : ''}
                  onClick={() => changeFilter('status', key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.filterGroup} role="group" aria-label="おへや">
            <span className={styles.filterLabel}>おへや</span>
            <div className={styles.filters}>
              {Object.entries(ROOM_FILTERS).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={room === key}
                  className={room === key ? styles.selected : ''}
                  onClick={() => changeFilter('room', key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
        <div className={styles.resultsPanel}>
          {data && lastPage !== null && page <= lastPage ? (
            <>
              <p className={styles.meta}>{data.total} 社</p>
              <Card>
                {data.items.length ? (
                  <div className={styles.companyList}>
                    <div className={styles.listHeader} aria-hidden="true">
                      <span>企業名</span>
                      <span className={styles.desktopCategory}>業界</span>
                      <span className={styles.desktopCategory}>職種</span>
                      <span>おへや</span>
                      <span>応募状態</span>
                      <span />
                    </div>
                    {data.items.map(company => <CompanyRow key={company.id} company={company} />)}
                  </div>
                ) : (
                  <Empty>{hasFilters ? '条件に一致する企業がありません。' : '企業がありません。登録してみましょう。'}</Empty>
                )}
              </Card>
              <div className={styles.paging}>
                <button disabled={page <= 1} onClick={() => changeFilter('page', String(page - 1))}>
                  前へ
                </button>
                <span>{page} / {lastPage}</span>
                <button
                  disabled={page * PAGE_SIZE >= data.total}
                  onClick={() => changeFilter('page', String(page + 1))}
                >
                  次へ
                </button>
              </div>
            </>
          ) : <Loading error={error} retry={refresh} />}
        </div>
      </div>
    </>
  )
}
