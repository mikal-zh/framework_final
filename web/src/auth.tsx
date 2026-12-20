import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { apiRequest, clearTokens, hasTokens, saveTokens } from './api'
import type { User } from './types'

interface AuthContextValue {
  user: User | null
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

interface LoginResponse {
  accessToken: string
  refreshToken: string
  user: User
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** Keeps the logged-in user for the whole app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(hasTokens())

  useEffect(() => {
    if (!hasTokens()) {
      return
    }
    apiRequest<User>('/auth/me')
      .then(setUser)
      .catch(clearTokens)
      .finally(() => setIsLoading(false))
  }, [])

  async function login(email: string, password: string) {
    const result = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    saveTokens(result)
    setUser(result.user)
  }

  function logout() {
    clearTokens()
    setUser(null)
  }

  if (isLoading) {
    return <p className="page muted">Loading…</p>
  }
  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}

/** Returns the current user and the login / logout functions. */
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return context
}

/** Shows its children only to a logged-in user, otherwise redirects to /login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}
