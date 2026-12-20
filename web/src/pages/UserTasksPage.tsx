import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../api'
import Avatar from '../components/Avatar'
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
    return <p className="alert error">{error}</p>
  }

  return (
    <>
      <Link to="/users" className="back-link">
        ← All users
      </Link>
      <div className="page-header">
        <div className="user-heading">
          <Avatar name={userName || '?'} />
          <div>
            <h1>{userName}</h1>
            <p className="muted">Public tasks · read-only</p>
          </div>
        </div>
      </div>

      {taskPage && taskPage.data.length === 0 && (
        <div className="card empty">
          <p>{userName} has no public tasks.</p>
        </div>
      )}
      {taskPage && taskPage.data.length > 0 && (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Category</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {taskPage.data.map((task) => (
                <tr key={task.id} className={task.isCompleted ? 'is-completed' : ''}>
                  <td>
                    <Link to={`/tasks/${task.id}`} className="task-title">
                      {task.title}
                    </Link>
                  </td>
                  <td>
                    <span className={`status ${task.isCompleted ? 'status-done' : 'status-todo'}`}>
                      {task.isCompleted ? 'Done' : 'To do'}
                    </span>
                  </td>
                  <td>
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td className="muted">{task.category?.name ?? '—'}</td>
                  <td className="muted">{formatDate(task.dueDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {taskPage && <Pagination meta={taskPage.meta} onChange={setPage} />}
    </>
  )
}
