import { ErrorState } from './ui/Feedback';

export default function LoadError({ retry, label = 'inventory' }) {
  return <ErrorState title={`Could not load ${label}`}
    description="Check your connection and access, then try again." retry={retry} />;
}
