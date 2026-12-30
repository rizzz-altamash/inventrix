import { useId } from 'react';
import styles from './AuthNetworkBackground.module.css';

export default function AuthNetworkBackground() {
  const id = useId();
  const hex = '#' + id + '-hex';
  const dots = `url(#${id}-dots)`;
  return (
    <svg className={styles.network} aria-hidden="true" focusable="false"
      fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round">
      <defs>
        <path id={id + '-hex'} d="M-46 0 -23 -40H23L46 0 23 40H-23Z" />
        <pattern id={id + '-dots'} width="14" height="20" patternUnits="userSpaceOnUse">
          <path strokeWidth="2" strokeLinecap="round" d="M3 4h.1 M10 14h.1" />
        </pattern>
      </defs>
      <svg width="50%" height="100%" viewBox="0 0 793 992" preserveAspectRatio="xMinYMin slice">
        <g opacity=".48">
          <use href={hex} x="200" y="80" />
          <use href={hex} x="85" y="250" />
          <use href={hex} x="154" y="210" />
          <use href={hex} x="154" y="290" />
          <use href={hex} x="110" y="685" />
          <g fill="currentColor" fillOpacity=".14">
            <use href={hex} x="85" y="330" />
            <use href={hex} x="254" y="490" />
            <use href={hex} x="340" y="194" />
          </g>
          <path d="M177 40V0 M246 80H274L297 57V0 M0 685H64 M87 725L64 760H42L14 732H0
            M133 725L149 741H236 M0 811H42L78 847H114 M254 249H367L433 183V117H320
            M361 249V320 M361 266H403L435 234H486 M175 632V698" />
        </g>
        <path d="M0 103H98L165 170H251L318 103H403L441 65H485
          M0 116H93L160 183H257L323 117 M84 103V36 M297 57L309 69H381
          M0 369H86L159 296H254L321 363V399 M0 382H91L164 309H248L307 368V417
          M86 369V435 M163 487V394L207 350H240 M78 495V563
          M0 563H82L137 618H213L316 515H354 M0 576H77L133 632H220L295 557H390" />
        <g fill={dots} stroke="none">
          <use href={hex} transform="translate(177 530) scale(1.18)" />
          <use href={hex} transform="translate(149 793) scale(.78)" />
          <use href={hex} transform="translate(312 310) scale(.62)" />
          <use href={hex} transform="translate(489 117) scale(.76)" />
        </g>
        <path strokeLinecap="round" strokeWidth="7" d="M86 369h.1 M86 435h.1 M307 417h.1 M361 320h.1 M175 698h.1 M114 847h.1 M433 117h.1" />
        <g fill="var(--canvas)" strokeWidth="1.6">
          <circle cx="84" cy="36" r="4" /><circle cx="381" cy="69" r="4" />
          <circle cx="254" cy="249" r="4" /><circle cx="240" cy="350" r="4" />
          <circle cx="78" cy="495" r="4" /><circle cx="354" cy="515" r="4" />
          <circle cx="236" cy="741" r="4" />
        </g>
      </svg>
      <svg x="50%" width="50%" height="100%" viewBox="793 0 793 992" preserveAspectRatio="xMaxYMax slice">
        <g opacity=".55">
          <path d="M1323 173H1393L1450 116H1525V65 M1393 173V244L1443 280
            M1393 244L1352 277 M1303 493V562L1356 615 M1500 347V400L1540 440V514
            M1500 400H1445L1422 435 M1004 821H1076L1108 789H1248 M1130 889V931
            M1459 729L1496 692H1549V628 M1468 685L1494 711H1586" />
          <use href={hex} x="1295" y="646" />
          <use href={hex} x="1226" y="686" />
          <use href={hex} x="1295" y="726" />
          <use href={hex} x="1215" y="858" />
          <g fill="currentColor" fillOpacity=".18">
            <use href={hex} x="1329" y="317" />
            <use href={hex} x="1226" y="766" />
            <use href={hex} x="1422" y="685" />
            <use href={hex} x="1284" y="898" />
            <use href={hex} x="1466" y="889" />
          </g>
        </g>
        <path d="M1586 133H1556L1520 169V236L1476 280H1443
          M1586 244H1535L1468 311H1382L1343 350H1264 M1586 260H1540L1472 328H1387L1304 411
          M1586 514H1527L1493 544H1432 M1586 525H1534L1455 598H1373L1335 636
          M1586 538H1539L1460 611H1378L1338 651 M1188 636H1255
          M1586 917H1556L1528 889V799L1450 721H1319L1253 787H1109L1030 866
          M1512 834V802L1445 735H1324L1258 801H1114L1049 866
          M1445 774H1393L1353 814V898H1330 M1353 898H1380L1400 929H1443
          M973 992L1034 931H1242 M986 992L1036 945H1242L1265 922" />
        <g fill={dots} stroke="none">
          <use href={hex} transform="translate(1398 475) scale(1.15)" />
          <use href={hex} transform="translate(1140 734) scale(.85)" />
          <use href={hex} transform="translate(1428 932) scale(.77)" />
        </g>
        <use href={hex} transform="translate(1457 201) scale(.85)" strokeDasharray="2 9" strokeWidth="2.5" />
        <path strokeLinecap="round" strokeWidth="7" d="M1303 493h.1 M1353 898h.1 M1512 834h.1" />
        <g fill="var(--canvas)" strokeWidth="1.6">
          <circle cx="1525" cy="65" r="4" /><circle cx="1323" cy="173" r="4" />
          <circle cx="1443" cy="280" r="4" /><circle cx="1264" cy="350" r="4" />
          <circle cx="1500" cy="347" r="4" /><circle cx="1432" cy="544" r="4" />
          <circle cx="1188" cy="636" r="4" /><circle cx="1549" cy="628" r="4" />
          <circle cx="1445" cy="774" r="4" /><circle cx="1004" cy="821" r="4" />
          <circle cx="1130" cy="889" r="4" />
        </g>
      </svg>
    </svg>
  );
}
