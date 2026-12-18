import { useEffect, useState, useCallback } from 'react'
import { api } from '../lib/api'

interface ResourceState<T> {
  key: string | null
  version: number
  data?: T
  error?: string
}

function useAsyncResource<T>(key: string | null, load: () => Promise<T>) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState<ResourceState<T>>({ key: null, version: -1 })

  useEffect(() => {
    if (key === null) return
    let active = true
    load().then(
      data => { if (active) setState({ key, version, data }) },
      err => { if (active) setState({ key, version, error: err.message }) },
    )
    return () => { active = false }
  }, [key, load, version])

  const refresh = useCallback(() => setVersion(value => value + 1), [])
  const current = state.key === key && state.version === version

  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: key !== null && !current,
    refresh,
  }
}

export function useResource<T>(path: string | null) {
  const load = useCallback(() => api<T>(path!), [path])
  return useAsyncResource(path || null, load)
}

export function useLoad<T>(load: () => Promise<T>) {
  return useAsyncResource('load', load)
}
