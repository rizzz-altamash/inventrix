import Brand from '../Brand';
import GeometricBackground from './GeometricBackground';
import styles from './AccessScreen.module.css';

export default function AccessScreen({ message = 'Checking access…' }) {
  return (
    <main className={styles.screen}>
      <GeometricBackground pulse />
      <div role="status" aria-atomic="true" className="flex flex-col items-center">
        <Brand className="flex-col gap-4 [&_svg]:size-16" wordClassName="text-3xl" />
        <span className="mt-2 text-sm text-secondary">{message}</span>
        <div className={styles.track} aria-hidden="true" />
      </div>
    </main>
  );
}
