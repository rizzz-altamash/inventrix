import styles from './landing.module.css';

// Isometric coordinates keep each carton aligned to the same warehouse grid.
const cartons = [
  [0, 0], [1, 0], [0, 1], [2, 0], [1, 1], [0, 2], [2, 1], [1, 2], [2, 2],
];

function Carton({ x, y, level, blue, entry }) {
  return <g transform={'translate(' + (300 + (x - y) * 68) + ' ' + (222 + (x + y) * 36 - level * 81) + ')'}>
    <use href={blue ? '#blueCarton' : '#iceCarton'} className={entry} />
  </g>;
}

// Share the two drawings across all sixteen positions.
function CartonDrawing({ blue }) {
  const tone = blue ? 'blue' : 'ice';
  return (
    <g id={tone + 'Carton'} strokeLinejoin="round">
      <g stroke={blue ? 'var(--blue-edge, #a4c5ff)' : 'var(--ice-edge, #f6faff)'} strokeWidth="1.4">
        <path d="M-64 0 0 34 0 110 -64 76Z" fill={'url(#' + tone + 'Left)'} />
        <path d="M64 0 0 34 0 110 64 76Z" fill={'url(#' + tone + 'Right)'} />
        <path d="M0-34 64 0 0 34 -64 0Z" fill={'url(#' + tone + 'Top)'} />
      </g>
      <path d="M-39-13 25 21V41L39 34V13L-25-21Z" fill={blue ? 'var(--blue-tape, #cbdcff)' : 'var(--ice-tape, #6991df)'} opacity=".48" />
      <g transform="translate(-54 41) skewY(28)" fill={blue ? 'var(--blue-mark, #fff)' : 'var(--ice-mark, #4466af)'}>
        <rect width="29" height="18" rx="2" opacity=".2" />
        <path d="M4 4h2v10H4zm4 0h1v10H8zm3 0h3v10h-3zm5 0h1v10h-1zm3 0h2v10h-2zm4 0h1v10h-1z" opacity=".85" />
      </g>
      <path d="M43 73v10m8-14v10" stroke="var(--blue-mark, white)" strokeWidth="3" opacity=".8" />
    </g>
  );
}

export default function StockIllustration() {
  return <svg viewBox="0 0 600 520" className={styles.art} aria-hidden="true">
    <defs>
      <CartonDrawing blue />
      <CartonDrawing />
      {[
        ['blueTop', '#8bbcff', '#275aff'], ['blueLeft', '#588dff', '#1640ed'], ['blueRight', '#234cff', '#071eaa'],
        ['iceTop', '#fff', '#dbe8ff'], ['iceLeft', '#f9fbff', '#afcaf5'], ['iceRight', '#b5d1ff', '#7799dc'],
      ].map(([id, start, end]) => <linearGradient key={id} id={id} x2="65%" y2="100%">
        <stop stopColor={`var(--${id}-start, ${start})`} />
        <stop offset="1" stopColor={`var(--${id}-end, ${end})`} />
      </linearGradient>)}
      <pattern id="stockGrid" width="136" height="72" patternUnits="userSpaceOnUse">
        <path d="M0 0 136 72M136 0 0 72" stroke="var(--accent)" opacity=".19" />
      </pattern>
      <radialGradient id="fadeGrid"><stop stopColor="white" /><stop offset="1" stopColor="white" stopOpacity="0" /></radialGradient>
      <mask id="gridMask"><rect width="600" height="520" fill="url(#fadeGrid)" /></mask>
    </defs>
    <rect width="600" height="520" fill="url(#stockGrid)" mask="url(#gridMask)" />
    <path d="M300 208 546 338 300 468 54 338Z" fill="var(--accent)" opacity=".09" />
    <path d="M300 187 560 325 300 463 40 325Z" fill="none" stroke="var(--accent)" strokeDasharray="5 6" opacity=".6" />
    {cartons.map(([x, y]) => <Carton key={x*3+y} x={x} y={y} level={0} blue={x === 2 && y !== 1} />)}
    {cartons.slice(0, 6).map(([x, y]) => <Carton key={x*3+y} x={x} y={y} level={1}
      blue={x === 1 || y === 2} entry={y === 2 ? styles.slideIn : undefined} />)}
    <Carton x={0} y={0} level={2.24} blue entry={styles.lift} />
    <g fill="none" stroke="var(--accent)" strokeWidth="1.5">
      <g className={styles.lift}>
        <path d="M334 82H428L458 52H567" />
        <circle cx="334" cy="82" r="5" fill="var(--surface)" />
      </g>
      <g className={styles.slideIn}>
        <path d="M139 216H76L42 182H14" />
        <circle cx="139" cy="216" r="5" fill="var(--surface)" />
      </g>
    </g>
    <g fill="var(--accent)" fontFamily="var(--font-geist-mono), monospace" fontSize="16" fontWeight="600">
      <text className={styles.lift} x="458" y="41">SKU 042</text>
      <text className={styles.slideIn} x="14" y="170">+12 IN</text>
    </g>
  </svg>;
}
