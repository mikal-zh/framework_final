import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest } from '../api'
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

  return (
    <>
      <h1>Categories</h1>
      <form onSubmit={handleCreate} className="inline-form">
        <input required placeholder="New category" value={newName} onChange={(event) => setNewName(event.target.value)} />
        <button type="submit">Add</button>
      </form>
      {error && <p className="error">{error}</p>}

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Tasks</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {categories.map((category) => (
            <tr key={category.id}>
              <td>
                {editingId === category.id ? (
                  <form onSubmit={(event) => handleRename(event, category)} className="inline-form">
                    <input required autoFocus value={editingName} onChange={(event) => setEditingName(event.target.value)} />
                    <button type="submit">Save</button>
                    <button type="button" className="secondary" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </form>
                ) : (
                  category.name
                )}
              </td>
              <td>{category._count?.tasks}</td>
              <td className="actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setEditingId(category.id)
                    setEditingName(category.name)
                  }}
                >
                  Rename
                </button>
                <button type="button" className="danger" onClick={() => handleDelete(category)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
