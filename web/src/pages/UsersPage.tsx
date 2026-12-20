import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../api'
import Avatar from '../components/Avatar'
import Pagination from '../components/Pagination'
import { pluralize } from '../types'
import type { Page } from '../types'

interface UserSummary {
  id: string
  name: string
  _count: { tasks: number }
}

export default function UsersPage() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [userPage, setUserPage] = useState<Page<UserSummary> | null>(null)

  useEffect(() => {
    const params = new URLSearchParams({ search, page: String(page) })
    apiRequest<Page<UserSummary>>(`/users?${params}`).then(setUserPage)
  }, [search, page])

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    setSearch(searchInput)
    setPage(1)
  }

  return (
    <div className="narrow">
      <div className="page-header">
        <div>
          <h1>Users</h1>
          <p className="muted">Find other users and browse the tasks they made public.</p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="card inline-form">
        <input
          type="search"
          placeholder="Search by name or email…"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <button type="submit" className="button secondary">
          Search
        </button>
      </form>

      {userPage && userPage.data.length === 0 && (
        <div className="card empty">
          <p>No users found.</p>
        </div>
      )}
      {userPage && userPage.data.length > 0 && (
        <ul className="card list">
          {userPage.data.map((user) => (
            <li key={user.id}>
              <Link to={`/users/${user.id}`} className="list-row list-link">
                <Avatar name={user.name} />
                <span className="grow list-title">{user.name}</span>
                <span className="muted">{pluralize(user._count.tasks, 'public task')}</span>
                <span className="chevron">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {userPage && <Pagination meta={userPage.meta} onChange={setPage} />}
    </div>
  )
}
