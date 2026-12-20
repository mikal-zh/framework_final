import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import Logo from '../components/Logo'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  if (user) {
    return <Navigate to="/tasks" replace />
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    try {
      await login(email, password)
      navigate('/tasks')
    } catch (loginError) {
      setError((loginError as Error).message)
    }
  }

  return (
    <main className="auth-page">
      <Logo />
      <div className="card auth-card">
        <h1>Welcome back</h1>
        <p className="muted">Log in to see your tasks.</p>
        <form onSubmit={handleSubmit} className="form">
          <label className="field">
            <span>Email</span>
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {error && <p className="alert error">{error}</p>}
          <button type="submit" className="button full">
            Log in
          </button>
        </form>
      </div>
      <p className="muted">
        No account yet? <Link to="/register">Create one</Link>
      </p>
    </main>
  )
}
