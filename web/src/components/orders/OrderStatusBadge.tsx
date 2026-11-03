import type { OrderStatus } from '../../api/types';
import { humanizeEnum } from '../../lib/format';
import { STATUS_BADGE_TONES } from '../../lib/order-status';
import { Badge } from '../ui/Layout';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={STATUS_BADGE_TONES[status]}>{humanizeEnum(status)}</Badge>;
}
