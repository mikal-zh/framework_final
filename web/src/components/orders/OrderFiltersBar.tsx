import { ORDER_STATUSES, type OrderStatus } from '../../api/types';
import { humanizeEnum } from '../../lib/format';
import { SelectField, TextField } from '../ui/FormField';

export interface OrderFiltersValue {
  status?: OrderStatus;
  from?: string;
  to?: string;
  search?: string;
}

interface OrderFiltersBarProps {
  value: OrderFiltersValue;
  onChange: (value: OrderFiltersValue) => void;
  showSearch?: boolean;
}

export function OrderFiltersBar({ value, onChange, showSearch = false }: OrderFiltersBarProps) {
  const update = (changes: Partial<OrderFiltersValue>) => onChange({ ...value, ...changes });

  return (
    <section
      aria-label="Order filters"
      className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
    >
      {showSearch && (
        <TextField
          label="Search"
          name="search"
          type="search"
          placeholder="Order number or customer…"
          value={value.search ?? ''}
          onChange={(event) => update({ search: event.target.value || undefined })}
        />
      )}
      <SelectField
        label="Status"
        name="status"
        value={value.status ?? ''}
        onChange={(event) =>
          update({ status: (event.target.value || undefined) as OrderStatus | undefined })
        }
      >
        <option value="">All statuses</option>
        {ORDER_STATUSES.map((status) => (
          <option key={status} value={status}>
            {humanizeEnum(status)}
          </option>
        ))}
      </SelectField>
      <TextField
        label="From"
        name="from"
        type="date"
        value={value.from ?? ''}
        max={value.to}
        onChange={(event) => update({ from: event.target.value || undefined })}
      />
      <TextField
        label="To"
        name="to"
        type="date"
        value={value.to ?? ''}
        min={value.from}
        onChange={(event) => update({ to: event.target.value || undefined })}
      />
    </section>
  );
}
