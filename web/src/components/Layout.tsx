import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'
import Avatar from './Avatar'
import Logo from './Logo'

export default function Layout() {
  const { user, logout } = useAuth()

  return (
    <>
      <header className="header">
        <div className="header-inner">
          <Link to="/tasks">
            <Logo />
          </Link>
          <nav className="nav">
            <NavLink to="/tasks">My tasks</NavLink>
            <NavLink to="/categories">Categories</NavLink>
            <NavLink to="/users">Users</NavLink>
          </nav>
          <div className="header-user">
            <Avatar name={user?.name ?? '?'} />
            <span>{user?.name}</span>
            <button type="button" className="button ghost" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  )
}
