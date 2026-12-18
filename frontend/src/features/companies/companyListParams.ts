export const PAGE_SIZE = 20

type FilterKey = 'search' | 'room' | 'status' | 'page'

export function getCompanyListParams(params: URLSearchParams) {
  const search = params.get('search') ?? ''
  const room = params.get('room') ?? ''
  const status = params.get('status') ?? ''
  const requestedPage = Number(params.get('page') ?? 1)
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000000
    ? requestedPage
    : 1
  const query = new URLSearchParams({
    search, room, status, page: String(page), limit: String(PAGE_SIZE),
  })
  return { search, room, status, page, query }
}

export function changeCompanyListFilter(params: URLSearchParams, key: FilterKey, value: string) {
  const next = new URLSearchParams(params)
  if (value) next.set(key, value)
  else next.delete(key)
  if (key !== 'page') next.delete('page')
  return next
}
