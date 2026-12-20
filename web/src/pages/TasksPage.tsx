import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiRequest } from '../api'
import Pagination from '../components/Pagination'
import PriorityBadge from '../components/PriorityBadge'
import { formatDate, isOverdue, pluralize, PRIORITIES } from '../types'
import type { Category, Page, Task } from '../types'

export default function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [taskPage, setTaskPage] = useState<Page<Task> | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [reloadCount, setReloadCount] = useState(0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const query = searchParams.toString()
  const hasFilters = [...searchParams.keys()].some((key) => key !== 'page')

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
    setMessage(`Sent ${result.reminders} reminder(s) and ${result.summaries} summary email(s). Check Mailpit.`)
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>My tasks</h1>
          {taskPage && <p className="muted">{pluralize(taskPage.meta.total, 'task')}</p>}
        </div>
        <div className="actions">
          <button type="button" className="button secondary" onClick={sendReminders}>
            Send reminders now
          </button>
          <Link to="/tasks/new" className="button">
            New task
          </Link>
        </div>
      </div>
      {message && <p className="alert success">{message}</p>}

      <div className="toolbar">
        <form onSubmit={handleSearch} className="search">
          <input
            key={searchParams.get('search')}
            name="search"
            type="search"
            placeholder="Search by title…"
            defaultValue={searchParams.get('search') ?? ''}
          />
          <button type="submit" className="button secondary">
            Search
          </button>
        </form>
        <select value={searchParams.get('priority') ?? ''} onChange={(event) => setFilter('priority', event.target.value)}>
          <option value="">Any priority</option>
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority.charAt(0) + priority.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
        <select value={searchParams.get('categoryId') ?? ''} onChange={(event) => setFilter('categoryId', event.target.value)}>
          <option value="">Any category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <select value={searchParams.get('status') ?? ''} onChange={(event) => setFilter('status', event.target.value)}>
          <option value="">Any status</option>
          <option value="todo">To do</option>
          <option value="done">Done</option>
        </select>
        <label className="date-range">
          Due
          <input type="date" value={searchParams.get('dueFrom') ?? ''} onChange={(event) => setFilter('dueFrom', event.target.value)} />
          to
          <input type="date" value={searchParams.get('dueTo') ?? ''} onChange={(event) => setFilter('dueTo', event.target.value)} />
        </label>
        {hasFilters && (
          <button type="button" className="button ghost" onClick={() => setSearchParams({})}>
            Clear filters
          </button>
        )}
      </div>

      {error && <p className="alert error">{error}</p>}
      {taskPage && taskPage.data.length === 0 && (
        <div className="card empty">
          <p>{hasFilters ? 'No task matches these filters.' : 'You have no tasks yet.'}</p>
          {!hasFilters && (
            <Link to="/tasks/new" className="button">
              Create your first task
            </Link>
          )}
        </div>
      )}
      {taskPage && taskPage.data.length > 0 && (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th className="column-check" />
                <th>Task</th>
                <th>Priority</th>
                <th>Category</th>
                <th>Due</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {taskPage.data.map((task) => (
                <tr key={task.id} className={task.isCompleted ? 'is-completed' : ''}>
                  <td className="column-check">
                    <input
                      type="checkbox"
                      className="check"
                      aria-label={task.isCompleted ? 'Mark as not done' : 'Mark as done'}
                      checked={task.isCompleted}
                      onChange={() => toggleTask(task)}
                    />
                  </td>
                  <td>
                    <Link to={`/tasks/${task.id}`} className="task-title">
                      {task.title}
                    </Link>
                    {task.isPublic && <span className="tag">Public</span>}
                  </td>
                  <td>
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td className="muted">{task.category?.name ?? '—'}</td>
                  <td className={isOverdue(task) ? 'overdue' : 'muted'}>{formatDate(task.dueDate)}</td>
                  <td>
                    <div className="row-actions">
                      <Link to={`/tasks/${task.id}/edit`} className="button ghost small">
                        Edit
                      </Link>
                      <button type="button" className="button ghost danger small" onClick={() => deleteTask(task)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {taskPage && <Pagination meta={taskPage.meta} onChange={(page) => setFilter('page', String(page))} />}
    </>
  )
}
