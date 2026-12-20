import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../api'
import { pluralize } from '../types'
import type { Category } from '../types'

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [error, setError] = useState('')

  function loadCategories() {
    apiRequest<Category[]>('/categories').then(setCategories)
  }

  useEffect(loadCategories, [])

  /** Runs an API call, shows its error if it fails, and reloads the list. */
  async function run(action: () => Promise<unknown>) {
    try {
      await action()
      setError('')
      loadCategories()
    } catch (actionError) {
      setError((actionError as Error).message)
    }
  }

  function handleCreate(event: FormEvent) {
    event.preventDefault()
    run(async () => {
      await apiRequest('/categories', { method: 'POST', body: JSON.stringify({ name: newName }) })
      setNewName('')
    })
  }

  function handleRename(event: FormEvent, category: Category) {
    event.preventDefault()
    run(async () => {
      await apiRequest(`/categories/${category.id}`, { method: 'PATCH', body: JSON.stringify({ name: editingName }) })
      setEditingId(null)
    })
  }

  function handleDelete(category: Category) {
    if (confirm(`Delete "${category.name}"? Its tasks will be kept without a category.`)) {
      run(() => apiRequest(`/categories/${category.id}`, { method: 'DELETE' }))
    }
  }

  function startEditing(category: Category) {
    setEditingId(category.id)
    setEditingName(category.name)
  }

  return (
    <div className="narrow">
      <div className="page-header">
        <div>
          <h1>Categories</h1>
          <p className="muted">Group your tasks. Deleting a category keeps its tasks.</p>
        </div>
      </div>

      <form onSubmit={handleCreate} className="card inline-form">
        <input required placeholder="New category name" value={newName} onChange={(event) => setNewName(event.target.value)} />
        <button type="submit" className="button">
          Add category
        </button>
      </form>
      {error && <p className="alert error">{error}</p>}

      {categories.length === 0 ? (
        <div className="card empty">
          <p>No categories yet.</p>
        </div>
      ) : (
        <ul className="card list">
          {categories.map((category) => (
            <li key={category.id} className="list-row">
              {editingId === category.id ? (
                <form onSubmit={(event) => handleRename(event, category)} className="inline-form grow">
                  <input required autoFocus value={editingName} onChange={(event) => setEditingName(event.target.value)} />
                  <button type="submit" className="button small">
                    Save
                  </button>
                  <button type="button" className="button ghost small" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <Link to={`/tasks?categoryId=${category.id}`} className="grow list-title">
                    {category.name}
                  </Link>
                  <span className="muted">{pluralize(category._count?.tasks ?? 0, 'task')}</span>
                  <div className="row-actions">
                    <button type="button" className="button ghost small" onClick={() => startEditing(category)}>
                      Rename
                    </button>
                    <button type="button" className="button ghost danger small" onClick={() => handleDelete(category)}>
                      Delete
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
