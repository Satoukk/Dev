import { auth } from './firebase'
import type { Company, Page } from '../types/domain'

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const token = await auth.currentUser?.getIdToken()
  if (!token) throw new Error('ログインしてください')

  const response = await fetch('/api/v1' + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + token,
      ...(data !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  })

  if (response.status === 204) return undefined as T

  const result = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(response.status, result?.error?.code ?? 'UNKNOWN', result?.error?.message ?? '通信に失敗しました')
  }
  return result.data as T
}

export async function allCompanies(): Promise<Company[]> {
  const items: Company[] = []
  for (let page = 1; ; page++) {
    const response = await api<Page<Company>>('/companies?limit=100&page=' + page)
    items.push(...response.items)
    if (items.length >= response.total || response.items.length === 0) return items
  }
}
