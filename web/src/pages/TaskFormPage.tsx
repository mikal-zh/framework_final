import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../api'
import { PRIORITIES } from '../types'
import type { Category, Priority, Task } from '../types'

const EMPTY_FORM = {
  title: '',
  description: '',
  priority: 'MEDIUM' as Priority,
  dueDate: '',
  categoryId: '',
  isPublic: false,
}

export default function TaskFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY_FORM)
  const [categories, setCategories] = useState<Category[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest<Category[]>('/categories').then(setCategories)
    if (!id) {
      return
    }
    apiRequest<Task>(`/tasks/${id}`).then((task) =>
      setForm({
        title: task.title,
        description: task.description ?? '',
        priority: task.priority,
        dueDate: task.dueDate?.slice(0, 10) ?? '',
        categoryId: task.categoryId ?? '',
        isPublic: task.isPublic,
      }),
    )
  }, [id])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const body = {
      ...form,
      dueDate: form.dueDate || null,
      categoryId: form.categoryId || null,
    }
    try {
      const task = await apiRequest<Task>(id ? `/tasks/${id}` : '/tasks', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      })
      navigate(`/tasks/${task.id}`)
    } catch (saveError) {
      setError((saveError as Error).message)
    }
  }

  return (
    <div className="narrow">
      <Link to={id ? `/tasks/${id}` : '/tasks'} className="back-link">
        ← Back
      </Link>
      <h1>{id ? 'Edit task' : 'New task'}</h1>
      <form onSubmit={handleSubmit} className="card form">
        <label className="field">
          <span>Title</span>
          <input required autoFocus value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </label>
        <label className="field">
          <span>
            Description <span className="optional">(optional)</span>
          </span>
          <textarea rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Priority</span>
            <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}>
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority.charAt(0) + priority.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Due date</span>
            <input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
          </label>
          <label className="field">
            <span>Category</span>
            <select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>
              <option value="">No category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="checkbox-field">
          <input type="checkbox" checked={form.isPublic} onChange={(event) => setForm({ ...form, isPublic: event.target.checked })} />
          <span>
            <strong>Make this task public</strong>
            <span className="hint">Other users will be able to see it, but not change it.</span>
          </span>
        </label>
        {error && <p className="alert error">{error}</p>}
        <div className="actions">
          <button type="submit" className="button">
            {id ? 'Save changes' : 'Create task'}
          </button>
          <button type="button" className="button secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
