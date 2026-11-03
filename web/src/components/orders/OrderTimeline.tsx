import type { OrderStatusChange } from '../../api/types';
import { formatDateTime, humanizeEnum } from '../../lib/format';

export function OrderTimeline({ statusHistory }: { statusHistory: OrderStatusChange[] }) {
  return (
    <ol className="relative flex flex-col gap-4 border-l-2 border-slate-200 pl-6">
      {statusHistory.map((statusChange) => (
        <li key={statusChange.id} className="relative">
          <span
            aria-hidden="true"
            className={`absolute -left-[31px] top-1 size-3.5 rounded-full border-2 border-white ${
              statusChange.toStatus === 'CANCELLED' ? 'bg-red-500' : 'bg-brand-500'
            }`}
          />
          <p className="font-medium">{humanizeEnum(statusChange.toStatus)}</p>
          <p className="text-xs text-slate-500">
            {formatDateTime(statusChange.changedAt)}
            {statusChange.changedBy &&
              ` · by ${statusChange.changedBy.fullName} (${humanizeEnum(statusChange.changedBy.role)})`}
          </p>
        </li>
      ))}
    </ol>
  );
}
