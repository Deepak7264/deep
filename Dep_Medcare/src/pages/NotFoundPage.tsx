import { Link } from 'react-router';
import { EmptyState } from '../components/ui/Primitives';

export function NotFoundPage() {
  return (
    <>
      <EmptyState message="This page does not exist." />
      <p style={{ textAlign: 'center', marginTop: 16 }}>
        <Link to="/">Back to the overview</Link>
      </p>
    </>
  );
}
