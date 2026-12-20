import type { Page } from '../types'

interface PaginationProps {
  meta: Page<unknown>['meta']
  onChange: (page: number) => void
}

export default function Pagination({ meta, onChange }: PaginationProps) {
  if (meta.totalPages <= 1) {
    return null
  }
  return (
    <div className="pagination">
      <button type="button" disabled={meta.page <= 1} onClick={() => onChange(meta.page - 1)}>
        Previous
      </button>
      <span>
        Page {meta.page} of {meta.totalPages}
      </span>
      <button
        type="button"
        disabled={meta.page >= meta.totalPages}
        onClick={() => onChange(meta.page + 1)}
      >
        Next
      </button>
    </div>
  )
}
