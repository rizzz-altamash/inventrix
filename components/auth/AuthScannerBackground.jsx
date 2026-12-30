import styles from './AuthScannerBackground.module.css';

function Scanner() {
  return (
    <svg viewBox="0 -104 520 1200" fill="none" stroke="currentColor" strokeWidth="1.3" focusable="false">
      <g transform="translate(-86 496)">
        <circle r="234" opacity=".25" />
        <circle r="324" opacity=".44" />
        <circle r="435" opacity=".5" />
        <circle r="499" opacity=".72" />
        <circle r="574" opacity=".18" />
        <circle r="392" strokeWidth="16" strokeDasharray="1 24" pathLength="2500" opacity=".62" />
      </g>
      <path d="M0 455H83L129 505H195 M297 176H391 M207 817H248L297 764H348" />
      <g fill="currentColor" stroke="none">
        <circle cx="195" cy="505" r="3" />
        <circle cx="391" cy="176" r="3" />
        <circle cx="348" cy="764" r="3" />
        <circle cx="203" cy="89" r="3" />
        <circle cx="336" cy="390" r="3" />
        <circle cx="195" cy="657" r="3" />
      </g>
      <g fill="var(--canvas)">
        <circle cx="143" cy="267" r="4" />
        <circle cx="177" cy="842" r="4" />
      </g>
    </svg>
  );
}

export default function AuthScannerBackground() {
  return (
    <div className={styles.scanner} aria-hidden="true">
      <Scanner />
      <Scanner />
    </div>
  );
}
