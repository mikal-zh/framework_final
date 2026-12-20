import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { API_URL, apiRequest } from '../api'
import { useAuth } from '../auth'
import PriorityBadge from '../components/PriorityBadge'
import { formatDate } from '../types'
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
    return error ? <p className="error">{error}</p> : <p>Loading…</p>
  }

  const isOwner = task.userId === user?.id

  return (
    <>
      <div className="title-row">
        <h1>{task.title}</h1>
        {isOwner && (
          <Link to={`/tasks/${task.id}/edit`} className="button">
            Edit
          </Link>
        )}
      </div>
      {!isOwner && <p className="muted">Shared by {task.user?.name} (read-only)</p>}

      <dl className="details">
        <dt>Status</dt>
        <dd>{task.isCompleted ? '✅ Done' : 'To do'}</dd>
        <dt>Priority</dt>
        <dd>
          <PriorityBadge priority={task.priority} />
        </dd>
        <dt>Due date</dt>
        <dd>{formatDate(task.dueDate)}</dd>
        <dt>Category</dt>
        <dd>{task.category?.name ?? '—'}</dd>
        <dt>Visibility</dt>
        <dd>{task.isPublic ? '🌐 Public' : 'Private'}</dd>
        <dt>Description</dt>
        <dd className="description">{task.description || '—'}</dd>
      </dl>

      <h2>Attachments</h2>
      {task.attachments?.length === 0 && <p className="muted">No attachments.</p>}
      <ul className="attachments">
        {task.attachments?.map((attachment) => (
          <li key={attachment.id}>
            <a href={API_URL + attachment.url} target="_blank" rel="noreferrer">
              {attachment.mimeType.startsWith('image/') ? (
                <img src={API_URL + attachment.url} alt={attachment.originalName} />
              ) : (
                <span>📄 {attachment.originalName}</span>
              )}
            </a>
            {isOwner && (
              <button type="button" className="danger" onClick={() => deleteAttachment(attachment)}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>

      {isOwner && (
        <form onSubmit={handleUpload} className="upload">
          <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          <button type="submit" disabled={!file}>
            Upload
          </button>
          <small className="muted">JPEG, PNG or PDF, 2 MB max.</small>
        </form>
      )}
      {error && <p className="error">{error}</p>}

      <p>
        <Link to={isOwner ? '/tasks' : `/users/${task.userId}`}>← Back</Link>
      </p>
    </>
  )
}
