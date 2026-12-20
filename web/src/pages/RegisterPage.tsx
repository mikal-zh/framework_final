import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../api'
import { useAuth } from '../auth'
import Logo from '../components/Logo'

export default function RegisterPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      })
      await login(email, password)
      navigate('/tasks')
    } catch (registerError) {
      setError((registerError as Error).message)
    }
  }

  return (
    <main className="auth-page">
      <Logo />
      <div className="card auth-card">
        <h1>Create your account</h1>
        <p className="muted">Organise your tasks and share the ones you want.</p>
        <form onSubmit={handleSubmit} className="form">
          <label className="field">
            <span>Name</span>
            <input required value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="field">
            <span>Email</span>
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} />
            <small className="hint">At least 8 characters, with an uppercase letter, a lowercase letter and a digit.</small>
          </label>
          {error && <p className="alert error">{error}</p>}
          <button type="submit" className="button full">
            Create account
          </button>
        </form>
      </div>
      <p className="muted">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </main>
  )
}
