import { useId } from 'react';
import styles from './AccessBackground.module.css';

export default function AccessBackground() {
  const id = useId();
  return (
    <div className={styles.background} aria-hidden="true">
      <svg focusable="false">
        <defs>
          <path id={id + '-hex'} d="M-32 0 -16 -28H16L32 0 16 28H-16Z" />
          <path id={id + '-traces'} d="
            M0 84H76L132 140H204L260 84H480
            M0 96H71L127 152H209L265 96H336
            M144 0V60L180 96H206
            M372 84V148L316 204V252L360 296H480
            M384 84V153L328 209V247L365 284H416
            M0 296H68L124 240H208L268 300V360
            M0 308H73L129 252H203L256 305V328
            M144 360V308L172 280H198
            M268 0V32L292 56H324
            M68 296V344 M76 84V32 M316 204H256" />
          <pattern id={id} width="480" height="360" patternUnits="userSpaceOnUse"
            fill="none" stroke="currentColor" strokeLinejoin="round">
            <g opacity=".16">
              <use href={'#' + id + '-hex'} x="76" y="204" />
              <use href={'#' + id + '-hex'} x="124" y="176" />
              <use href={'#' + id + '-hex'} x="124" y="232" />
              <use href={'#' + id + '-hex'} x="420" y="210" />
              <use href={'#' + id + '-hex'} x="372" y="238" />
              <use href={'#' + id + '-hex'} transform="translate(420 210) scale(.72)" />
            </g>
            <use href={'#' + id + '-traces'} opacity=".32" />
            <use href={'#' + id + '-traces'} className={styles.scan} />
            <g fill="var(--canvas)" opacity=".75">
              <circle cx="206" cy="96" r="4" />
              <circle cx="336" cy="96" r="3" />
              <circle cx="256" cy="204" r="4" />
              <circle cx="416" cy="284" r="3" />
              <circle cx="198" cy="280" r="3" />
              <circle cx="76" cy="32" r="3" />
            </g>
            <path strokeLinecap="round" strokeWidth="5" opacity=".6"
              d="M372 84h.1 M68 296h.1 M256 328h.1 M324 56h.1 M68 344h.1 M420 210h.1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
}
