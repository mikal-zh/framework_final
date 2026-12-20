import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { API_URL, apiRequest } from '../api'
import { useAuth } from '../auth'
import PriorityBadge from '../components/PriorityBadge'
import { formatDate, formatFileSize, isOverdue } from '../types'
import type { Attachment, Task } from '../types'

export default function TaskDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [task, setTask] = useState<Task | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [reloadCount, setReloadCount] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest<Task>(`/tasks/${id}`)
      .then(setTask)
      .catch((loadError: Error) => setError(loadError.message))
  }, [id, reloadCount])

  async function toggleTask() {
    await apiRequest(`/tasks/${id}/toggle`, { method: 'PATCH' })
    setReloadCount(reloadCount + 1)
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (!file) {
      return
    }
    const formData = new FormData()
    formData.append('file', file)
    try {
      await apiRequest(`/tasks/${id}/attachments`, { method: 'POST', body: formData })
      setError('')
      setFile(null)
      form.reset()
      setReloadCount(reloadCount + 1)
    } catch (uploadError) {
      setError((uploadError as Error).message)
    }
  }

  async function deleteAttachment(attachment: Attachment) {
    await apiRequest(`/tasks/${id}/attachments/${attachment.id}`, { method: 'DELETE' })
    setReloadCount(reloadCount + 1)
  }

  if (!task) {
    return error ? <p className="alert error">{error}</p> : <p className="muted">Loading…</p>
  }

  const isOwner = task.userId === user?.id

  return (
    <div className="narrow">
      <Link to={isOwner ? '/tasks' : `/users/${task.userId}`} className="back-link">
        ← {isOwner ? 'My tasks' : `${task.user?.name}'s tasks`}
      </Link>

      <div className="page-header">
        <div>
          <h1 className={task.isCompleted ? 'is-completed-title' : ''}>{task.title}</h1>
          <div className="badges">
            <span className={`status ${task.isCompleted ? 'status-done' : 'status-todo'}`}>
              {task.isCompleted ? 'Done' : 'To do'}
            </span>
            <PriorityBadge priority={task.priority} />
            <span className="tag">{task.isPublic ? 'Public' : 'Private'}</span>
          </div>
        </div>
        {isOwner && (
          <div className="actions">
            <button type="button" className="button secondary" onClick={toggleTask}>
              {task.isCompleted ? 'Mark as not done' : 'Mark as done'}
            </button>
            <Link to={`/tasks/${task.id}/edit`} className="button">
              Edit
            </Link>
          </div>
        )}
      </div>
      {!isOwner && <p className="alert info">Shared by {task.user?.name}. You can read this task, but not change it.</p>}

      <section className="card">
        <dl className="details">
          <dt>Due date</dt>
          <dd className={isOverdue(task) ? 'overdue' : ''}>{formatDate(task.dueDate)}</dd>
          <dt>Category</dt>
          <dd>{task.category?.name ?? '—'}</dd>
          <dt>Description</dt>
          <dd className="description">{task.description || <span className="muted">No description.</span>}</dd>
        </dl>
      </section>

      <section className="card">
        <h2>Attachments</h2>
        {task.attachments?.length === 0 && <p className="muted">No attachments yet.</p>}
        <ul className="attachments">
          {task.attachments?.map((attachment) => (
            <li key={attachment.id} className="attachment">
              <a href={API_URL + attachment.url} target="_blank" rel="noreferrer" className="attachment-preview">
                {attachment.mimeType.startsWith('image/') ? (
                  <img src={API_URL + attachment.url} alt={attachment.originalName} />
                ) : (
                  <span className="file-icon">PDF</span>
                )}
              </a>
              <span className="attachment-name" title={attachment.originalName}>
                {attachment.originalName}
              </span>
              <span className="hint">{formatFileSize(attachment.size)}</span>
              {isOwner && (
                <button type="button" className="button ghost danger small" onClick={() => deleteAttachment(attachment)}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>

        {isOwner && (
          <form onSubmit={handleUpload} className="upload">
            <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            <button type="submit" className="button" disabled={!file}>
              Upload
            </button>
            <span className="hint">JPEG, PNG or PDF, 2 MB max.</span>
          </form>
        )}
        {error && <p className="alert error">{error}</p>}
      </section>
    </div>
  )
}
