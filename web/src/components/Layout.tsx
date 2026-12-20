import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'

export default function Layout() {
  const { user, logout } = useAuth()

  return (
    <>
      <nav className="navbar">
        <strong>TodoShare</strong>
        <NavLink to="/tasks">My tasks</NavLink>
        <NavLink to="/categories">Categories</NavLink>
        <NavLink to="/users">Users</NavLink>
        <span className="spacer" />
        <span>{user?.name}</span>
        <button type="button" onClick={logout}>
          Logout
        </button>
      </nav>
      <main className="page">
        <Outlet />
      </main>
    </>
  )
}
