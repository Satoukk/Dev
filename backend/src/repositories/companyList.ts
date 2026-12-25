export const LATEST_APPLICATION_ORDER = 'applied_on DESC,created_at DESC,id DESC'

interface CompanyListOptions {
  uid: string
  search: string
  room: string | null
  status: string | null
  page: number
  limit: number
  industry?: string | null
  jobType?: string | null
  sort?: string | null
}

// 件数と一覧で同じ絞り込み条件を使用し、ページ分割前に対象を確定する。
export function companyListQueries({ uid, search, room, status, page, limit, industry, jobType, sort }: CompanyListOptions) {
  const filters = ['user_id=?', 'instr(lower(name),lower(?))>0']
  const args: string[] = [uid, search]

  if (room === 'unassigned') {
    filters.push('room_code IS NULL')
  } else if (room) {
    filters.push('room_code=?')
    args.push(room)
  }

  if (status === 'not_applied') {
    filters.push('NOT EXISTS (SELECT 1 FROM applications WHERE company_id=companies.id)')
  } else if (status) {
    // 企業一覧に表示する最新応募と同じ順位で1件を選んでから状態を比較する。
    filters.push(
      '(SELECT status FROM applications WHERE company_id=companies.id ORDER BY '
        + LATEST_APPLICATION_ORDER + ' LIMIT 1)=?',
    )
    args.push(status)
  }

  if (industry) { filters.push("instr(lower(COALESCE(industry,'')),lower(?))>0"); args.push(industry) }
  if (jobType) { filters.push("instr(lower(COALESCE(job_type,'')),lower(?))>0"); args.push(jobType) }
  const order = sort === 'name' ? 'name COLLATE NOCASE ASC,id ASC' : sort === 'oldest' ? 'created_at ASC,id ASC' : 'created_at DESC,id DESC'
  const where = filters.join(' AND ')
  return {
    countSql: 'SELECT count(*) AS total FROM companies WHERE ' + where,
    countArgs: args,
    listSql: 'SELECT * FROM companies WHERE ' + where + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?',
    listArgs: [...args, limit, (page - 1) * limit],
  }
}
