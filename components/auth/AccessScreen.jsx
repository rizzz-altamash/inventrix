import { CubeIcon } from '@heroicons/react/24/outline';
import styles from './AccessScreen.module.css';

export default function AccessScreen({ message = 'Checking access…' }) {
  return (
    <main className={styles.screen}>
      <div role="status" aria-atomic="true" className="flex flex-col items-center">
        <div className={styles.mark} aria-hidden="true">
          <CubeIcon className="size-11" />
        </div>
        <span className="mt-6 text-3xl font-bold tracking-tight">Inventrix</span>
        <span className="mt-2 text-sm text-indigo-100">{message}</span>
        <div className={styles.track} aria-hidden="true" />
      </div>
    </main>
  );
}
