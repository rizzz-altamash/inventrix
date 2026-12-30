import Brand from '../Brand';
import AccessBackground from './AccessBackground';
import styles from './AccessScreen.module.css';

const defaultMessage = 'Checking access…';

export default function AccessScreen({ message = defaultMessage }) {
  return (
    <main className={styles.screen}>
      {message === defaultMessage && <AccessBackground />}
      <div role="status" aria-atomic="true" className="flex flex-col items-center">
        <Brand className="flex-col gap-4 [&_svg]:size-16" wordClassName="text-3xl" />
        <span className="mt-2 text-sm text-secondary">{message}</span>
        <div className={message === defaultMessage ? styles.spinner : styles.track} aria-hidden="true" />
      </div>
    </main>
  );
}
