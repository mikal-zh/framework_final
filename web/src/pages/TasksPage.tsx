import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiRequest } from '../api'
import Pagination from '../components/Pagination'
import PriorityBadge from '../components/PriorityBadge'
import { formatDate, isOverdue, PRIORITIES } from '../types'
import type { Category, Page, Task } from '../types'

export default function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [taskPage, setTaskPage] = useState<Page<Task> | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [reloadCount, setReloadCount] = useState(0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const query = searchParams.toString()

  useEffect(() => {
    apiRequest<Category[]>('/categories').then(setCategories)
  }, [])

  useEffect(() => {
    apiRequest<Page<Task>>(`/tasks?${query}`)
      .then(setTaskPage)
      .catch((loadError: Error) => setError(loadError.message))
  }, [query, reloadCount])

  /** Changes one filter in the URL and goes back to page 1. */
  function setFilter(name: string, value: string) {
    const nextParams = new URLSearchParams(searchParams)
    if (value) {
      nextParams.set(name, value)
    } else {
      nextParams.delete(name)
    }
    if (name !== 'page') {
      nextParams.delete('page')
    }
    setSearchParams(nextParams)
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setFilter('search', String(formData.get('search')))
  }

  async function toggleTask(task: Task) {
    await apiRequest(`/tasks/${task.id}/toggle`, { method: 'PATCH' })
    setReloadCount(reloadCount + 1)
  }

  async function deleteTask(task: Task) {
    if (!confirm(`Delete "${task.title}"?`)) {
      return
    }
    await apiRequest(`/tasks/${task.id}`, { method: 'DELETE' })
    setReloadCount(reloadCount + 1)
  }

  async function sendReminders() {
    const result = await apiRequest<{ reminders: number; summaries: number }>('/reminders/send-now', {
      method: 'POST',
    })
    setMessage(`Sent ${result.reminders} reminder(s) and ${result.summaries} summary email(s).`)
  }

  return (
    <>
      <div className="title-row">
        <h1>My tasks</h1>
        <button type="button" className="secondary" onClick={sendReminders}>
          Send reminders now
        </button>
        <Link to="/tasks/new" className="button">
          New task
        </Link>
      </div>
      {message && <p className="success">{message}</p>}

      <div className="filters">
        <form onSubmit={handleSearch}>
          <input name="search" placeholder="Search by title" defaultValue={searchParams.get('search') ?? ''} />
          <button type="submit">Search</button>
        </form>
        <select value={searchParams.get('priority') ?? ''} onChange={(event) => setFilter('priority', event.target.value)}>
          <option value="">All priorities</option>
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </select>
        <select value={searchParams.get('categoryId') ?? ''} onChange={(event) => setFilter('categoryId', event.target.value)}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <select value={searchParams.get('status') ?? ''} onChange={(event) => setFilter('status', event.target.value)}>
          <option value="">All statuses</option>
          <option value="todo">To do</option>
          <option value="done">Done</option>
        </select>
        <label>
          Due from
          <input type="date" value={searchParams.get('dueFrom') ?? ''} onChange={(event) => setFilter('dueFrom', event.target.value)} />
        </label>
        <label>
          to
          <input type="date" value={searchParams.get('dueTo') ?? ''} onChange={(event) => setFilter('dueTo', event.target.value)} />
        </label>
        <button type="button" className="secondary" onClick={() => setSearchParams({})}>
          Reset
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {taskPage && (
        <>
          <p className="muted">{taskPage.meta.total} task(s)</p>
          <table>
            <thead>
              <tr>
                <th>Done</th>
                <th>Title</th>
                <th>Priority</th>
                <th>Category</th>
                <th>Due</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {taskPage.data.map((task) => (
                <tr key={task.id} className={task.isCompleted ? 'completed' : ''}>
                  <td>
                    <input type="checkbox" checked={task.isCompleted} onChange={() => toggleTask(task)} />
                  </td>
                  <td>
                    <Link to={`/tasks/${task.id}`}>{task.title}</Link> {task.isPublic && <span title="Public">🌐</span>}
                  </td>
                  <td>
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td>{task.category?.name ?? '—'}</td>
                  <td className={isOverdue(task) ? 'overdue' : ''}>{formatDate(task.dueDate)}</td>
                  <td className="actions">
                    <Link to={`/tasks/${task.id}/edit`}>Edit</Link>
                    <button type="button" className="danger" onClick={() => deleteTask(task)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination meta={taskPage.meta} onChange={(page) => setFilter('page', String(page))} />
        </>
      )}
    </>
  )
}
