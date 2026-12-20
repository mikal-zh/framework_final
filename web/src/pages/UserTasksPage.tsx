import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../api'
import Pagination from '../components/Pagination'
import PriorityBadge from '../components/PriorityBadge'
import { formatDate } from '../types'
import type { Page, Task } from '../types'

export default function UserTasksPage() {
  const { id } = useParams()
  const [userName, setUserName] = useState('')
  const [page, setPage] = useState(1)
  const [taskPage, setTaskPage] = useState<Page<Task> | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest<{ name: string }>(`/users/${id}`)
      .then((user) => setUserName(user.name))
      .catch((loadError: Error) => setError(loadError.message))
  }, [id])

  useEffect(() => {
    apiRequest<Page<Task>>(`/users/${id}/tasks?page=${page}`).then(setTaskPage)
  }, [id, page])

  if (error) {
    return <p className="error">{error}</p>
  }

  return (
    <>
      <h1>{userName}'s public tasks</h1>
      <p className="muted">Read-only: you can look, but not change anything.</p>
      {taskPage && (
        <>
          <table>
            <thead>
              <tr>
                <th>Status</th>
                <th>Title</th>
                <th>Priority</th>
                <th>Category</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {taskPage.data.map((task) => (
                <tr key={task.id} className={task.isCompleted ? 'completed' : ''}>
                  <td>{task.isCompleted ? '✅' : '⬜'}</td>
                  <td>
                    <Link to={`/tasks/${task.id}`}>{task.title}</Link>
                  </td>
                  <td>
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td>{task.category?.name ?? '—'}</td>
                  <td>{formatDate(task.dueDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {taskPage.data.length === 0 && <p className="muted">No public tasks.</p>}
          <Pagination meta={taskPage.meta} onChange={setPage} />
        </>
      )}
      <p>
        <Link to="/users">← All users</Link>
      </p>
    </>
  )
}
