export type Priority = 'LOW' | 'MEDIUM' | 'HIGH'

export interface User {
  id: string
  email: string
  name: string
}

export interface Category {
  id: string
  name: string
  _count?: { tasks: number }
}

export interface Attachment {
  id: string
  originalName: string
  mimeType: string
  size: number
  url: string
}

export interface Task {
  id: string
  title: string
  description: string | null
  priority: Priority
  dueDate: string | null
  isCompleted: boolean
  isPublic: boolean
  userId: string
  categoryId: string | null
  category: { id: string; name: string } | null
  attachments?: Attachment[]
  user?: { id: string; name: string }
}

export interface Page<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

export const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH']

/** Shows a due date as YYYY-MM-DD, or a dash when there is none. */
export function formatDate(date: string | null) {
  return date ? date.slice(0, 10) : '—'
}

/** True when the task is not done and its due date is before today. */
export function isOverdue(task: Task) {
  const today = new Date().toISOString().slice(0, 10)
  return !task.isCompleted && task.dueDate !== null && task.dueDate.slice(0, 10) < today
}
