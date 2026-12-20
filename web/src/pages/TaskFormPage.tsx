import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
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
    <>
      <h1>{id ? 'Edit task' : 'New task'}</h1>
      <form onSubmit={handleSubmit} className="form">
        <label>
          Title
          <input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </label>
        <label>
          Description
          <textarea rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </label>
        <label>
          Priority
          <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}>
            {PRIORITIES.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
        </label>
        <label>
          Category
          <select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>
            <option value="">No category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={form.isPublic} onChange={(event) => setForm({ ...form, isPublic: event.target.checked })} />
          Public (other users can see this task)
        </label>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="submit">Save</button>
          <button type="button" className="secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
        </div>
      </form>
    </>
  )
}
