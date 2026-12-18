import { createContext, useContext } from 'react'
import type { User } from 'firebase/auth'

interface AuthState {
  user: User | null
  loading: boolean
  ready: boolean
  error: string
  retry: () => void
}

export const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  ready: false,
  error: '',
  retry: () => {},
})

export function useAuth() {
  return useContext(AuthContext)
}
