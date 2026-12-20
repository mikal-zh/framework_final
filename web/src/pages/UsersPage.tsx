import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../api'
import Pagination from '../components/Pagination'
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
    <>
      <h1>Users</h1>
      <form onSubmit={handleSearch} className="inline-form">
        <input placeholder="Search by name or email" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
        <button type="submit">Search</button>
      </form>
      {userPage && (
        <>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Public tasks</th>
              </tr>
            </thead>
            <tbody>
              {userPage.data.map((user) => (
                <tr key={user.id}>
                  <td>
                    <Link to={`/users/${user.id}`}>{user.name}</Link>
                  </td>
                  <td>{user._count.tasks}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {userPage.data.length === 0 && <p className="muted">No users found.</p>}
          <Pagination meta={userPage.meta} onChange={setPage} />
        </>
      )}
    </>
  )
}
