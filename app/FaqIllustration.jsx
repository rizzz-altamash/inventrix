import { memo, useEffect, useId, useRef, useState } from 'react';
import styles from './faqIllustration.module.css';

const ramps = {
  front: ['--mid', '--blue', '--deep'],
  side: ['--blue', '--deep', '--shade'],
  flap: ['--rim', '--ice', '--light'],
  bevel: ['--light', '--rim', '--mid', '--deep'],
  mark: ['--mid', '--blue', '--deep'],
  limb: ['--silver', '--white', '--shell', '--silver'],
  glass: ['--night', '--glass-light', '--visor', '--night'],
};

const lights = {
  porcelain: ['--white', '--white', '--shell', '--silver'],
  joint: ['--light', '--blue', '--deep', '--shade'],
  tip: ['--white', '--eye', '--blue', '--deep'],
  glow: ['--eye', '--clear'],
  reflection: ['--rim', '--clear'],
  shadow: ['--shadow', '--clear'],
};

function Paints({ id }) {
  const stops = colors => colors.map((color, i) =>
      <stop key={i} offset={i / (colors.length - 1)}
        stopColor={`var(${color === '--clear' ? colors[0] : color})`}
        stopOpacity={color === '--clear' ? 0 : 1} />);
  return <defs>
    {Object.entries(ramps).map(([name, colors]) =>
      <linearGradient key={name} id={id(name)} x2={name === 'bevel' ? '.2' : '1'} y2={name === 'limb' ? '.25' : '1'}>
        {stops(colors)}
      </linearGradient>)}
    {Object.entries(lights).map(([name, colors]) =>
      <radialGradient key={name} id={id(name)} {...(colors.length > 2 ? { cx: '.36', cy: '.24', r: '.8' } : {})}>
        {stops(colors)}
      </radialGradient>)}
  </defs>;
}

function Ground({ paint }) {
  return <g>
    <g fill="none" stroke="var(--light)" strokeWidth=".65">
      <path opacity=".27" d="M28 430 176 508 452 363M80 402 277 506M134 374 371 499M192 350 425 473M246 324 460 437M80 457 273 355M129 483 335 374M258 517 457 412M336 504 442 448" />
      <path strokeDasharray="4 4" d="M28 430 176 352 324 430 176 508Z" />
    </g>
    <g fill={paint('shadow')}>
      <ellipse className={styles.shadow} cx="176" cy="436" rx="143" ry="70" />
      <ellipse cx="366" cy="448" rx="110" ry="54" />
      <ellipse cx="344" cy="470" rx="85" ry="25" />
    </g>
  </g>;
}

function InventoryBox({ paint }) {
  return <g stroke="var(--light)" strokeWidth=".8">
    <path fill={paint('front')} d="M88 323 176 361V480L88 436Z" />
    <path fill={paint('side')} d="M176 361 260 323V435L176 480Z" />
    <path fill="var(--shade)" opacity=".3" stroke="none" d="M88 330H260V376L209 400 176 363 145 402 88 376Z" />
    <path fill={paint('flap')} d="M88 323 59 293 133 259 176 284Z M176 284 216 261 287 293 260 323Z" />
    <path fill={paint('front')} d="M88 323 176 284 260 323 176 361Z" />
    <path fill="var(--mid)" opacity=".54" d="M88 323 176 284V361Z" />
    <path fill={paint('reflection')} stroke="none" d="M88 323 176 284 260 323 176 361Z" />
    <g fill={paint('flap')} stroke="var(--rim)">
      <path d="M88 323 176 361 145 393 59 355Z" />
      <path d="M176 361 260 323 288 353 208 392Z" />
    </g>
    <g transform="translate(98 395) skewY(26)" fill="white" stroke="none">
      <rect width="33" height="21" rx="2" opacity=".3" />
      <path d="M4 5h2v11H4zm4 0h1v11H8zm4 0h3v11h-3zm5 0h2v11h-2zm4 0h1v11h-1zm4 0h3v11h-3zM51 34h18v2H51zm4-3V15h-3l4-7 4 7h-3v16zm10 0V15h-3l4-7 4 7h-3v16z" />
    </g>
  </g>;
}

function QuestionMark({ paint }) {
  return <g className={styles.question}>
    <ellipse cx="183" cy="312" rx="58" ry="25" fill={paint('reflection')} />
    <path fill={paint('bevel')} d="M148 139 171 126C207 109 255 130 253 175Q253 199 229 218Q209 232 209 257L194 268 176 234 210 190 176 158 171 182 156 191Z" />
    <path fill={paint('mark')} stroke="var(--mid)" d="M126 188Q123 188 124 178C127 114 235 119 233 188C233 227 193 224 195 265Q195 268 192 268L163 265Q160 265 160 262C157 207 201 212 197 183C194 161 155 158 156 190Z" />
    <path fill="none" stroke="var(--rim)" opacity=".7" d="M154 136C194 124 234 148 233 188" />
    <path fill={paint('bevel')} d="M168 279 181 270A22 22 0 0 1 205 307L192 317Z" />
    <circle cx="180" cy="298" r="22" fill={paint('mark')} />
  </g>;
}

function Head({ paint }) {
  return <g className={styles.head}>
    <path d="M405 263 420 231" stroke={paint('front')} strokeWidth="5" />
    <circle cx="406" cy="261" r="7" fill={paint('joint')} />
    <circle cx="420" cy="231" r="10.5" fill={paint('tip')} />
    <circle opacity=".25" className={styles.pulse} cx="420" cy="231" r="18" fill={paint('glow')} />
    <path fill={paint('porcelain')} stroke="var(--shell)" d="M293 308Q297 268 312 257C331 241 398 250 426 267Q446 277 440 308L434 335Q429 362 393 360C367 359 320 346 303 335Q289 327 293 308Z" />
    <path fill="var(--white)" opacity=".65" d="M307 267Q324 235 409 264Q348 251 307 267Z" />
    <path fill={paint('front')} d="M353 257 365 253 388 258 376 264Z" />
    <path stroke="var(--silver)" strokeWidth="2" d="M413 281l2 11m2-10 2 11m2-11 2 11m2-10 2 11m2-10 2 10" />
    <g transform="translate(421 322) rotate(16)">
      <ellipse cx="-3" rx="18" ry="23" fill={paint('joint')} />
      <ellipse rx="14" ry="20" fill={paint('side')} />
      <ellipse rx="9" ry="13" fill="none" stroke="var(--eye)" strokeWidth="2.5" />
    </g>
    <g transform="translate(346 301) rotate(14)">
      <rect x="-49" y="-29" width="98" height="58" rx="18" fill={paint('glass')} stroke="var(--silver)" strokeWidth="2" />
      <path fill="white" opacity=".15" d="M-45 10V-9Q-45-26-28-26H19Q-32-21-45 10Z" />
      {[-23, 17].map(x => <g key={x} transform={'translate(' + x + ' -5)'}>
        <ellipse rx="24" ry="25" fill={paint('glow')} opacity=".65" />
        <g className={styles.eye}>
          <ellipse rx="10" ry="11.5" fill="var(--eye)" />
          <circle cx="-2" cy="-4" r="6.5" fill="#0974ce" />
          <circle cx="3" cy="-7" r="3.2" fill="white" />
        </g>
      </g>)}
    </g>
  </g>;
}

function Boot({ paint, x, y }) {
  return <g transform={`translate(${x} ${y})`}>
    <circle cx="47" cy="-31" r="20" fill={paint('joint')} />
    <g transform="rotate(-34)">
      <path fill={paint('limb')} d="M-2-20H51C70-20 72 19 51 20H-2Z" />
      <path fill="none" stroke="var(--silver)" opacity=".6" d="M12-20C25-18 25 16 12 20" />
    </g>
    <g transform="skewY(21)">
      <rect x="-17" y="-22" width="38" height="42" rx="17" fill={paint('front')} />
      <rect x="-18" y="-18" width="36" height="39" rx="15" fill={paint('side')} />
      <path d="M-16-8H16M-18 1H18M-16 10H16" stroke="var(--shade)" strokeWidth="1.4" opacity=".55" />
    </g>
  </g>;
}

function MiraRobot({ paint }) {
  return <g>
    <ellipse cx="392" cy="439" rx="31" ry="24" fill={paint('porcelain')} />
    {/* The raised arm folds behind the forearm and the near edge of the torso. */}
    <circle cx="340" cy="376" r="18" fill={paint('joint')} />
    <path fill={paint('limb')} d="M324 374Q315 391 297 400L307 418Q327 411 343 386Q338 374 324 374Z" />
    <path fill={paint('limb')} d="M330 405Q328 348 360 349Q414 350 411 422L370 440Z" />
    <g transform="rotate(13 351 388)">
      <rect x="333" y="370" width="36" height="35" rx="9" fill={paint('joint')} />
      <path d="M344 395V382L351 391 358 382V395" fill="none" stroke="white" strokeWidth="3.4" />
    </g>
    <ellipse cx="365" cy="358" rx="17" ry="10" fill={paint('side')} />
    <Boot paint={paint} x="300" y="454" />
    <Boot paint={paint} x="350" y="468" />
    <circle cx="397" cy="386" r="18" fill={paint('joint')} />
    <path fill={paint('porcelain')} d="M366 407 384 386C393 377 410 390 401 401L382 421Z" />
    <circle cx="375" cy="413" r="12" fill={paint('joint')} />
    <path fill={paint('porcelain')} d="M330 416Q346 408 365 404C375 403 380 422 371 426Q354 432 339 433Z" />
    <g fill={paint('porcelain')} stroke="var(--silver)" strokeWidth=".5">
      <path d="M325 419Q306 427 305 443Q307 449 311 445L327 431Z" />
      <path d="M330 421Q310 428 310 449Q312 455 317 451L332 435Z" />
      <path d="M335 424Q316 431 316 452Q319 458 323 453L335 438Z" />
      <path d="M340 428Q322 434 322 453Q326 458 329 454Q330 445 338 441Q344 437 340 428Z" />
    </g>
    <path fill={paint('joint')} d="M320 420Q327 410 338 415Q347 420 342 436Q339 428 332 427Q325 426 320 420Z" />
    <circle cx="299" cy="406" r="18" fill={paint('joint')} />
    <path fill={paint('limb')} d="M284 399Q285 380 298 361L319 367Q318 388 311 403C307 414 282 408 284 399Z" />
    <Head paint={paint} />
    <circle cx="308" cy="363" r="11" fill={paint('side')} />
    <g fill={paint('porcelain')} stroke="var(--silver)" strokeWidth=".6">
      <path d="M301 351Q308 334 328 331C336 330 337 338 330 339L314 346Z" />
      <path d="M308 344Q330 336 333 350Q334 357 327 355L320 350 310 356Z" />
      <path d="M311 352Q327 344 328 356Q327 362 321 359L314 365Z" />
    </g>
    <ellipse cx="309" cy="355" rx="10" ry="12" fill={paint('joint')} />
  </g>;
}

function MotionControl() {
  const [paused, setPaused] = useState(false);
  return <button type="button" className={styles.control} aria-label="Pause MIRA animation"
    aria-pressed={paused} onClick={() => setPaused(value => !value)}>
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <path d={paused ? 'M4 2L14 8 4 14Z' : 'M3 2H6V14H3ZM10 2H13V14H10Z'} />
    </svg>
  </button>;
}

function FaqIllustration() {
  const scene = useRef(null);
  useEffect(() => {
    const svg = scene.current;
    if (!window.IntersectionObserver) return;
    let visible = false;
    const sync = () => svg.toggleAttribute('data-playing', visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { threshold: .3 });
    observer.observe(svg);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  const prefix = useId();
  const id = name => prefix + '-' + name;
  const paint = name => 'url(#' + id(name) + ')';
  return <div className={styles.frame}>
    <svg viewBox="16 96 464 430" preserveAspectRatio="xMidYMid meet"
      ref={scene} className={styles.scene} aria-hidden="true" focusable="false" strokeLinejoin="round">
      <Paints id={id} />
      <Ground paint={paint} />
      <InventoryBox paint={paint} />
      <QuestionMark paint={paint} />
      <MiraRobot paint={paint} />
      {[[98, 222, 1], [272, 128, 1.1], [271, 247, .8], [360, 192, .55]].map(([x, y, scale], i) =>
        <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
          <path className={styles.star} style={{ animationDelay: i * .32 + 's' }}
            fill="var(--light)" d="M0-11Q1-1 10 0Q1 1 0 11Q-1 1-10 0Q-1-1 0-11Z" />
        </g>)}
    </svg>
    <MotionControl />
  </div>;
}

export default memo(FaqIllustration);
