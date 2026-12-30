import styles from './GeometricBackground.module.css';

export default function GeometricBackground({ pulse = false }) {
  return (
    <div aria-hidden="true" className={pulse ? styles.access : styles.auth}>
      <div className={styles.grid} />
    </div>
  );
}
