import { Link } from 'react-router';
import { EmptyState } from '../components/ui/Feedback';

export function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      description="The page you are looking for does not exist or was moved."
      action={
        <Link to="/" className="text-sm font-medium text-brand-600 hover:underline">
          Back to the catalogue
        </Link>
      }
    />
  );
}
