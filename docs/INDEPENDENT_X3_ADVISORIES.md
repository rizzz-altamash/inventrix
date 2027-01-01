# Independent X3 dependency evidence

Audited on 2027-01-01 with npm 11.19.1. See [review decisions](INDEPENDENT_X3.md) for exposure and release conditions. Versions and advisory ranges are snapshot evidence. A package can have multiple paths and advisories. Each row shows a shortest dependency path to the installed copy. Parent-only findings inherit the leaf disposition. The production column refers to npm classification.

| Run | Dependency path | Installed | Production | Severity | Advisory | Affected range |
| --- | --- | --- | --- | --- | --- | --- |
| Final | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch | 9.0.9 | No | moderate | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | `>=7.0.0 <11.0.1` |
| Final | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch | 9.0.9 | No | moderate | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | `>=7.4.0 <=11.0.7` |
| Final | mongodb | 5.9.2 | Yes | critical | [GHSA-qmhq-mh7j-xr7c](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c) | `>=3.3.3 <7.8.0` |
| Final | mongoose -> mongodb | 6.20.0 | Yes | critical | [GHSA-qmhq-mh7j-xr7c](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c) | `>=3.3.3 <7.8.0` |
| Final | mongoose -> mongodb | 6.20.0 | Yes | high | [GHSA-77w5-j825-v4qm](https://github.com/advisories/GHSA-77w5-j825-v4qm) | `>=6.11.0 <6.22.0` |
| Final | mongoose -> mongodb | 6.20.0 | Yes | moderate | [GHSA-c5cf-gf4q-92vj](https://github.com/advisories/GHSA-c5cf-gf4q-92vj) | `>=6.7.0 <7.9.0` |
| Final | nodemailer | 7.0.13 | Yes | low | [GHSA-c7w3-x93f-qmm8](https://github.com/advisories/GHSA-c7w3-x93f-qmm8) | `<8.0.4` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-vvjj-xcjg-gr5g](https://github.com/advisories/GHSA-vvjj-xcjg-gr5g) | `<=8.0.4` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-268h-hp4c-crq3](https://github.com/advisories/GHSA-268h-hp4c-crq3) | `<=8.0.8` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-wqvq-jvpq-h66f](https://github.com/advisories/GHSA-wqvq-jvpq-h66f) | `<=8.0.8` |
| Final | nodemailer | 7.0.13 | Yes | high | [GHSA-p6gq-j5cr-w38f](https://github.com/advisories/GHSA-p6gq-j5cr-w38f) | `<=9.0.0` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-8m3c-c648-2xjj](https://github.com/advisories/GHSA-8m3c-c648-2xjj) | `<=9.1.0` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-wmmp-3585-3rmp](https://github.com/advisories/GHSA-wmmp-3585-3rmp) | `<9.1.0` |
| Final | nodemailer | 7.0.13 | Yes | high | [GHSA-2x7j-588g-ccc2](https://github.com/advisories/GHSA-2x7j-588g-ccc2) | `<9.1.0` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-cc9r-2j5m-2m83](https://github.com/advisories/GHSA-cc9r-2j5m-2m83) | `>=6.9.16 <9.1.0` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-6vj9-mwq6-2f5v](https://github.com/advisories/GHSA-6vj9-mwq6-2f5v) | `>=5.0.0 <10.0.2` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-8vvx-rff5-p5rq](https://github.com/advisories/GHSA-8vvx-rff5-p5rq) | `<10.0.2` |
| Final | nodemailer | 7.0.13 | Yes | high | [GHSA-v53p-9fqp-m79j](https://github.com/advisories/GHSA-v53p-9fqp-m79j) | `<=10.0.5` |
| Final | nodemailer | 7.0.13 | Yes | high | [GHSA-r7g4-qg5f-qqm2](https://github.com/advisories/GHSA-r7g4-qg5f-qqm2) | `<=8.0.7` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-39m8-27wv-hr27](https://github.com/advisories/GHSA-39m8-27wv-hr27) | `>=3.0.0 <=10.0.9` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-8c8m-p3m8-cjg8](https://github.com/advisories/GHSA-8c8m-p3m8-cjg8) | `>=3.0.0 <10.1.4` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-m943-m63m-w62w](https://github.com/advisories/GHSA-m943-m63m-w62w) | `>=3.0.0 <10.1.4` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-85x2-q946-cp5h](https://github.com/advisories/GHSA-85x2-q946-cp5h) | `>=3.0.0 <10.1.4` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-4ffr-jq9g-5ffx](https://github.com/advisories/GHSA-4ffr-jq9g-5ffx) | `>=3.0.0 <=10.0.12` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-g73g-hqqh-jr95](https://github.com/advisories/GHSA-g73g-hqqh-jr95) | `>=3.0.0 <=10.0.12` |
| Final | nodemailer | 7.0.13 | Yes | moderate | [GHSA-4g23-2xm8-66gc](https://github.com/advisories/GHSA-4g23-2xm8-66gc) | `>=3.0.0 <=10.0.9` |
| Final | next-pwa -> workbox-webpack-plugin -> workbox-build -> rollup-plugin-terser -> serialize-javascript | 4.0.0 | Yes | high | [GHSA-5c6j-r48x-rmvq](https://github.com/advisories/GHSA-5c6j-r48x-rmvq) | `<=7.0.2` |
| Final | next-pwa -> workbox-webpack-plugin -> workbox-build -> rollup-plugin-terser -> serialize-javascript | 4.0.0 | Yes | low | [GHSA-m5mm-p8h7-m29v](https://github.com/advisories/GHSA-m5mm-p8h7-m29v) | `<7.1.3` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-25mm-r35j-6hgm](https://github.com/advisories/GHSA-25mm-r35j-6hgm) | `>=7.5.22 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-mhqm-9wj8-w7r4](https://github.com/advisories/GHSA-mhqm-9wj8-w7r4) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-jmj2-9c5q-vw73](https://github.com/advisories/GHSA-jmj2-9c5q-vw73) | `>=7.5.5 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-hqgx-p3r3-2cfg](https://github.com/advisories/GHSA-hqgx-p3r3-2cfg) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-gvrf-jx37-rjv5](https://github.com/advisories/GHSA-gvrf-jx37-rjv5) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-6wwr-g865-f46r](https://github.com/advisories/GHSA-6wwr-g865-f46r) | `>=7.5.22 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-4pf9-5fpx-xmr6](https://github.com/advisories/GHSA-4pf9-5fpx-xmr6) | `>=7.5.5 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-3wwj-8j6r-q339](https://github.com/advisories/GHSA-3wwj-8j6r-q339) | `>=7.5.5 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-98v3-7xjr-fg83](https://github.com/advisories/GHSA-98v3-7xjr-fg83) | `>=7.5.22 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-wpwg-r92p-fjjh](https://github.com/advisories/GHSA-wpwg-r92p-fjjh) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-rgjp-p5j7-w36x](https://github.com/advisories/GHSA-rgjp-p5j7-w36x) | `>=7.5.0 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-qv2w-fc3h-pm27](https://github.com/advisories/GHSA-qv2w-fc3h-pm27) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | moderate | [GHSA-p96f-8xj2-g85p](https://github.com/advisories/GHSA-p96f-8xj2-g85p) | `>=7.0.0 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-mpg7-vg3p-wc3m](https://github.com/advisories/GHSA-mpg7-vg3p-wc3m) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-ffhw-4r4q-5cwv](https://github.com/advisories/GHSA-ffhw-4r4q-5cwv) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-7c32-79xj-j3jp](https://github.com/advisories/GHSA-7c32-79xj-j3jp) | `<8.0.2` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-72fp-85cc-g945](https://github.com/advisories/GHSA-72fp-85cc-g945) | `>=7.5.22 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-xm6h-2993-3ch9](https://github.com/advisories/GHSA-xm6h-2993-3ch9) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-9hmx-4f52-v64x](https://github.com/advisories/GHSA-9hmx-4f52-v64x) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-5qxq-cgm8-6j7r](https://github.com/advisories/GHSA-5qxq-cgm8-6j7r) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-343g-5v7x-x325](https://github.com/advisories/GHSA-343g-5v7x-x325) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | high | [GHSA-9239-v992-p74f](https://github.com/advisories/GHSA-9239-v992-p74f) | `<8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | low | [GHSA-hjrx-998g-jwmr](https://github.com/advisories/GHSA-hjrx-998g-jwmr) | `<8.1.1` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | low | [GHSA-9pfw-68pj-348w](https://github.com/advisories/GHSA-9pfw-68pj-348w) | `<=8.1.2` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | low | [GHSA-2h56-6pjq-xv8m](https://github.com/advisories/GHSA-2h56-6pjq-xv8m) | `<=8.1.5` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | moderate | [GHSA-5vw7-xqq4-x9hg](https://github.com/advisories/GHSA-5vw7-xqq4-x9hg) | `>=7.0.0 <8.1.4` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | moderate | [GHSA-5mp5-f8vr-fwgg](https://github.com/advisories/GHSA-5mp5-f8vr-fwgg) | `<=8.0.3` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | moderate | [GHSA-qm2x-gh7j-rqqf](https://github.com/advisories/GHSA-qm2x-gh7j-rqqf) | `<=8.0.2` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | moderate | [GHSA-8282-h5g3-523j](https://github.com/advisories/GHSA-8282-h5g3-523j) | `<=8.0.4` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | moderate | [GHSA-844h-fxvq-x544](https://github.com/advisories/GHSA-844h-fxvq-x544) | `<=8.0.4` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | moderate | [GHSA-p4w4-63wp-74wq](https://github.com/advisories/GHSA-p4w4-63wp-74wq) | `<=8.0.4` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | moderate | [GHSA-fv35-hr65-fh5c](https://github.com/advisories/GHSA-fv35-hr65-fh5c) | `>=6.1.9 <8.0.0` |
| Final | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.5.24 | No | low | [GHSA-q375-c72j-q2hj](https://github.com/advisories/GHSA-q375-c72j-q2hj) | `<=8.2.0` |
| Baseline | next-pwa -> babel-loader -> @babel/core | 7.28.0 | Yes | low | [GHSA-4x5r-pxfx-6jf8](https://github.com/advisories/GHSA-4x5r-pxfx-6jf8) | `<=7.29.0` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @babel/preset-env -> @babel/plugin-transform-modules-systemjs | 7.27.1 | Yes | high | [GHSA-fv7c-fp4j-7gwp](https://github.com/advisories/GHSA-fv7c-fp4j-7gwp) | `>=7.12.0 <=7.29.3` |
| Baseline | eslint -> @humanfs/node | 0.16.6 | No | moderate | [GHSA-p498-v437-472g](https://github.com/advisories/GHSA-p498-v437-472g) | `<0.16.8` |
| Baseline | @eslint/eslintrc -> ajv | 6.12.6 | Yes | moderate | [GHSA-2g4f-4pwh-qvx6](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6) | `<6.14.0` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv-formats -> ajv | 8.17.1 | Yes | moderate | [GHSA-2g4f-4pwh-qvx6](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6) | `>=7.0.0-alpha.0 <8.18.0` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv | 8.17.1 | Yes | moderate | [GHSA-2g4f-4pwh-qvx6](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6) | `>=7.0.0-alpha.0 <8.18.0` |
| Baseline | next-pwa -> babel-loader -> webpack -> schema-utils -> ajv | 8.17.1 | Yes | moderate | [GHSA-2g4f-4pwh-qvx6](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6) | `>=7.0.0-alpha.0 <8.18.0` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> ajv | 8.17.1 | Yes | moderate | [GHSA-2g4f-4pwh-qvx6](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6) | `>=7.0.0-alpha.0 <8.18.0` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch -> brace-expansion | 2.0.2 | No | moderate | [GHSA-f886-m6hf-6m8v](https://github.com/advisories/GHSA-f886-m6hf-6m8v) | `>=2.0.0 <2.0.3` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch -> brace-expansion | 2.0.2 | No | high | [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) | `>=2.0.0 <2.1.2` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch -> brace-expansion | 2.0.2 | No | high | [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) | `>=2.0.0 <2.1.3` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch -> brace-expansion | 2.0.2 | No | high | [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) | `>=2.0.0 <2.1.4` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch -> brace-expansion | 2.0.2 | No | moderate | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) | `>=2.0.0 <2.1.7` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch -> brace-expansion | 2.0.2 | No | high | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) | `>=2.0.0 <2.1.6` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch -> brace-expansion | 2.0.2 | No | high | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) | `>=2.0.0 <2.1.5` |
| Baseline | @eslint/eslintrc -> minimatch -> brace-expansion | 1.1.12 | Yes | moderate | [GHSA-f886-m6hf-6m8v](https://github.com/advisories/GHSA-f886-m6hf-6m8v) | `<1.1.13` |
| Baseline | @eslint/eslintrc -> minimatch -> brace-expansion | 1.1.12 | Yes | high | [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) | `<1.1.16` |
| Baseline | @eslint/eslintrc -> minimatch -> brace-expansion | 1.1.12 | Yes | high | [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) | `<1.1.17` |
| Baseline | @eslint/eslintrc -> minimatch -> brace-expansion | 1.1.12 | Yes | high | [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) | `<1.1.18` |
| Baseline | @eslint/eslintrc -> minimatch -> brace-expansion | 1.1.12 | Yes | moderate | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) | `<1.1.21` |
| Baseline | @eslint/eslintrc -> minimatch -> brace-expansion | 1.1.12 | Yes | high | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) | `<1.1.20` |
| Baseline | @eslint/eslintrc -> minimatch -> brace-expansion | 1.1.12 | Yes | high | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) | `<1.1.19` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch -> brace-expansion | 2.0.2 | Yes | moderate | [GHSA-f886-m6hf-6m8v](https://github.com/advisories/GHSA-f886-m6hf-6m8v) | `>=2.0.0 <2.0.3` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch -> brace-expansion | 2.0.2 | Yes | high | [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) | `>=2.0.0 <2.1.2` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch -> brace-expansion | 2.0.2 | Yes | high | [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) | `>=2.0.0 <2.1.3` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch -> brace-expansion | 2.0.2 | Yes | high | [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) | `>=2.0.0 <2.1.4` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch -> brace-expansion | 2.0.2 | Yes | moderate | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) | `>=2.0.0 <2.1.7` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch -> brace-expansion | 2.0.2 | Yes | high | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) | `>=2.0.0 <2.1.6` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch -> brace-expansion | 2.0.2 | Yes | high | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) | `>=2.0.0 <2.1.5` |
| Baseline | next-pwa -> babel-loader -> webpack -> browserslist | 4.25.1 | Yes | high | [GHSA-c83g-rgw3-j3cx](https://github.com/advisories/GHSA-c83g-rgw3-j3cx) | `<=4.28.6` |
| Baseline | next-pwa -> babel-loader -> webpack -> browserslist | 4.25.1 | Yes | high | [GHSA-73wf-gq98-2v4g](https://github.com/advisories/GHSA-73wf-gq98-2v4g) | `<=4.28.6` |
| Baseline | eslint -> cross-spawn | 7.0.6 | No | critical | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) | `>=7.0.0 <7.1.0` |
| Baseline | eslint -> cross-spawn | 7.0.6 | No | high | [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) | `>=7.0.4 <7.1.0` |
| Baseline | eslint -> cross-spawn | 7.0.6 | No | high | [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) | `>=7.0.0 <7.1.1` |
| Baseline | socket.io -> engine.io | 6.6.4 | Yes | high | [GHSA-r635-g3xr-vw7x](https://github.com/advisories/GHSA-r635-g3xr-vw7x) | `>=4.1.0 <6.6.7` |
| Baseline | socket.io -> engine.io | 6.6.4 | Yes | high | [GHSA-gr94-w7qr-f4j3](https://github.com/advisories/GHSA-gr94-w7qr-f4j3) | `>=6.5.0 <6.6.7` |
| Baseline | socket.io -> engine.io | 6.6.4 | Yes | high | [GHSA-2gc4-cqfq-p2gv](https://github.com/advisories/GHSA-2gc4-cqfq-p2gv) | `>=6.6.0 <6.6.10` |
| Baseline | socket.io -> engine.io | 6.6.4 | Yes | high | [GHSA-v775-f652-7rv6](https://github.com/advisories/GHSA-v775-f652-7rv6) | `<6.6.12` |
| Baseline | socket.io -> engine.io | 6.6.4 | Yes | high | [GHSA-c8pq-854x-25q2](https://github.com/advisories/GHSA-c8pq-854x-25q2) | `<6.6.13` |
| Baseline | recharts -> es-toolkit | 1.39.7 | Yes | high | [GHSA-mc5p-3gj7-h877](https://github.com/advisories/GHSA-mc5p-3gj7-h877) | `>=1.26.0 <1.53.1` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | high | [GHSA-v2hh-gcrm-f6hx](https://github.com/advisories/GHSA-v2hh-gcrm-f6hx) | `>=3.0.0 <=3.1.3` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | high | [GHSA-7p8r-x3mc-p8w7](https://github.com/advisories/GHSA-7p8r-x3mc-p8w7) | `>=3.0.0 <3.1.5` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | high | [GHSA-q3j6-qgpj-74h6](https://github.com/advisories/GHSA-q3j6-qgpj-74h6) | `>=3.0.0 <=3.1.0` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | high | [GHSA-v39h-62p7-jpjc](https://github.com/advisories/GHSA-v39h-62p7-jpjc) | `>=3.0.0 <=3.1.1` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | high | [GHSA-f65p-4m7j-42xc](https://github.com/advisories/GHSA-f65p-4m7j-42xc) | `>=3.0.0 <3.1.6` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | high | [GHSA-jqff-g426-hqxp](https://github.com/advisories/GHSA-jqff-g426-hqxp) | `>=3.0.0 <3.1.6` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | high | [GHSA-4c8g-83qw-93j6](https://github.com/advisories/GHSA-4c8g-83qw-93j6) | `>=3.0.0 <3.1.3` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | high | [GHSA-qw65-cvwx-89v3](https://github.com/advisories/GHSA-qw65-cvwx-89v3) | `>=3.0.0 <3.1.7` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | moderate | [GHSA-hrr3-gc8f-f4qj](https://github.com/advisories/GHSA-hrr3-gc8f-f4qj) | `>=3.0.0 <3.1.8` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | moderate | [GHSA-w74x-v6f9-j3xg](https://github.com/advisories/GHSA-w74x-v6f9-j3xg) | `>=3.0.0 <3.1.9` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | low | [GHSA-xhq7-xmqj-769h](https://github.com/advisories/GHSA-xhq7-xmqj-769h) | `>=3.0.0 <3.1.9` |
| Baseline | next-pwa -> terser-webpack-plugin -> schema-utils -> ajv -> fast-uri | 3.0.6 | Yes | low | [GHSA-333x-w4r6-6crp](https://github.com/advisories/GHSA-333x-w4r6-6crp) | `>=3.0.0 <3.1.9` |
| Baseline | eslint -> file-entry-cache -> flat-cache -> flatted | 3.3.3 | No | high | [GHSA-25h7-pfq9-p65f](https://github.com/advisories/GHSA-25h7-pfq9-p65f) | `<3.4.0` |
| Baseline | eslint -> file-entry-cache -> flat-cache -> flatted | 3.3.3 | No | high | [GHSA-rf6f-7fwh-wjgh](https://github.com/advisories/GHSA-rf6f-7fwh-wjgh) | `<=3.4.1` |
| Baseline | mongodb -> socks -> ip-address | 9.0.5 | Yes | moderate | [GHSA-v2v4-37r5-5v8g](https://github.com/advisories/GHSA-v2v4-37r5-5v8g) | `<=10.1.0` |
| Baseline | mongodb -> socks -> ip-address | 9.0.5 | Yes | high | [GHSA-mwp4-54f8-5fhr](https://github.com/advisories/GHSA-mwp4-54f8-5fhr) | `<=10.3.0` |
| Baseline | mongodb -> socks -> ip-address | 9.0.5 | Yes | moderate | [GHSA-rpw4-54j3-4h4q](https://github.com/advisories/GHSA-rpw4-54j3-4h4q) | `<=10.5.0` |
| Baseline | mongodb -> socks -> ip-address | 9.0.5 | Yes | moderate | [GHSA-j6r3-76f7-8jcv](https://github.com/advisories/GHSA-j6r3-76f7-8jcv) | `<=10.7.0` |
| Baseline | mongodb -> socks -> ip-address | 9.0.5 | Yes | moderate | [GHSA-h3mg-xc3c-68pw](https://github.com/advisories/GHSA-h3mg-xc3c-68pw) | `<=10.7.0` |
| Baseline | mongodb -> socks -> ip-address | 9.0.5 | Yes | moderate | [GHSA-rxp7-6hxx-x8q5](https://github.com/advisories/GHSA-rxp7-6hxx-x8q5) | `<=10.7.3` |
| Baseline | @eslint/eslintrc -> js-yaml | 4.1.0 | No | moderate | [GHSA-mh29-5h37-fv8m](https://github.com/advisories/GHSA-mh29-5h37-fv8m) | `>=4.0.0 <4.1.1` |
| Baseline | @eslint/eslintrc -> js-yaml | 4.1.0 | No | moderate | [GHSA-h67p-54hq-rp68](https://github.com/advisories/GHSA-h67p-54hq-rp68) | `>=4.0.0 <=4.1.1` |
| Baseline | @eslint/eslintrc -> js-yaml | 4.1.0 | No | high | [GHSA-52cp-r559-cp3m](https://github.com/advisories/GHSA-52cp-r559-cp3m) | `>=4.0.0 <4.3.0` |
| Baseline | @eslint/eslintrc -> js-yaml | 4.1.0 | No | high | [GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj) | `>=4.0.0 <4.3.1` |
| Baseline | @eslint/eslintrc -> js-yaml | 4.1.0 | No | high | [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh) | `>=4.0.0 <4.3.2` |
| Baseline | @eslint/eslintrc -> js-yaml | 4.1.0 | No | high | [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j) | `>=4.0.0 <4.3.3` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> lodash | 4.17.21 | Yes | high | [GHSA-r5fr-rjxr-66jc](https://github.com/advisories/GHSA-r5fr-rjxr-66jc) | `>=4.0.0 <=4.17.23` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> lodash | 4.17.21 | Yes | moderate | [GHSA-xxjr-mmjv-4gpg](https://github.com/advisories/GHSA-xxjr-mmjv-4gpg) | `>=4.0.0 <=4.17.22` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch | 9.0.5 | No | high | [GHSA-3ppc-4f35-3m26](https://github.com/advisories/GHSA-3ppc-4f35-3m26) | `>=9.0.0 <9.0.6` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch | 9.0.5 | No | high | [GHSA-7r86-cg39-jmmj](https://github.com/advisories/GHSA-7r86-cg39-jmmj) | `>=9.0.0 <9.0.7` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch | 9.0.5 | No | high | [GHSA-23c5-xmqv-rm74](https://github.com/advisories/GHSA-23c5-xmqv-rm74) | `>=9.0.0 <9.0.7` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch | 9.0.5 | No | moderate | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | `>=7.0.0 <11.0.1` |
| Baseline | eslint-config-next -> @typescript-eslint/parser -> @typescript-eslint/typescript-estree -> minimatch | 9.0.5 | No | moderate | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | `>=7.4.0 <=11.0.7` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch | 5.1.6 | Yes | high | [GHSA-3ppc-4f35-3m26](https://github.com/advisories/GHSA-3ppc-4f35-3m26) | `>=5.0.0 <5.1.7` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch | 5.1.6 | Yes | high | [GHSA-7r86-cg39-jmmj](https://github.com/advisories/GHSA-7r86-cg39-jmmj) | `>=5.0.0 <5.1.8` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @surma/rollup-plugin-off-main-thread -> ejs -> jake -> filelist -> minimatch | 5.1.6 | Yes | high | [GHSA-23c5-xmqv-rm74](https://github.com/advisories/GHSA-23c5-xmqv-rm74) | `>=5.0.0 <5.1.8` |
| Baseline | @eslint/eslintrc -> minimatch | 3.1.2 | Yes | high | [GHSA-3ppc-4f35-3m26](https://github.com/advisories/GHSA-3ppc-4f35-3m26) | `<3.1.3` |
| Baseline | @eslint/eslintrc -> minimatch | 3.1.2 | Yes | high | [GHSA-7r86-cg39-jmmj](https://github.com/advisories/GHSA-7r86-cg39-jmmj) | `<3.1.3` |
| Baseline | @eslint/eslintrc -> minimatch | 3.1.2 | Yes | high | [GHSA-23c5-xmqv-rm74](https://github.com/advisories/GHSA-23c5-xmqv-rm74) | `<3.1.4` |
| Baseline | mongodb | 5.9.2 | Yes | critical | [GHSA-qmhq-mh7j-xr7c](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c) | `>=3.3.3 <7.8.0` |
| Baseline | mongoose -> mongodb | 6.17.0 | Yes | critical | [GHSA-qmhq-mh7j-xr7c](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c) | `>=3.3.3 <7.8.0` |
| Baseline | mongoose -> mongodb | 6.17.0 | Yes | high | [GHSA-77w5-j825-v4qm](https://github.com/advisories/GHSA-77w5-j825-v4qm) | `>=6.11.0 <6.22.0` |
| Baseline | mongoose -> mongodb | 6.17.0 | Yes | moderate | [GHSA-c5cf-gf4q-92vj](https://github.com/advisories/GHSA-c5cf-gf4q-92vj) | `>=6.7.0 <7.9.0` |
| Baseline | mongoose | 8.16.4 | Yes | high | [GHSA-wpg9-53fq-2r8h](https://github.com/advisories/GHSA-wpg9-53fq-2r8h) | `>=8.0.0 <=8.22.0` |
| Baseline | mongoose | 8.16.4 | Yes | moderate | [GHSA-664h-wqgq-64gw](https://github.com/advisories/GHSA-664h-wqgq-64gw) | `>=8.0.0 <8.24.1` |
| Baseline | mongoose | 8.16.4 | Yes | high | [GHSA-gg4r-jv3p-qx3c](https://github.com/advisories/GHSA-gg4r-jv3p-qx3c) | `>=8.0.0 <8.24.7` |
| Baseline | mongoose | 8.16.4 | Yes | critical | [GHSA-pcrw-h46h-c93h](https://github.com/advisories/GHSA-pcrw-h46h-c93h) | `>=8.0.0 <8.24.3` |
| Baseline | mongoose | 8.16.4 | Yes | moderate | [GHSA-wr5m-5jph-8m96](https://github.com/advisories/GHSA-wr5m-5jph-8m96) | `>=8.0.0 <8.24.7` |
| Baseline | mongoose | 8.16.4 | Yes | high | [GHSA-8332-j7wj-wjw4](https://github.com/advisories/GHSA-8332-j7wj-wjw4) | `>=8.0.0 <8.24.7` |
| Baseline | mongoose | 8.16.4 | Yes | moderate | [GHSA-6972-9mcm-vhwj](https://github.com/advisories/GHSA-6972-9mcm-vhwj) | `>=8.0.0 <8.24.7` |
| Baseline | mongoose | 8.16.4 | Yes | moderate | [GHSA-25v4-hrwm-qj9f](https://github.com/advisories/GHSA-25v4-hrwm-qj9f) | `>=8.0.0 <8.24.10` |
| Baseline | mongoose | 8.16.4 | Yes | high | [GHSA-xfcm-rmv3-crmq](https://github.com/advisories/GHSA-xfcm-rmv3-crmq) | `>=8.5.0 <8.24.10` |
| Baseline | mongoose | 8.16.4 | Yes | moderate | [GHSA-5554-xpxf-j3jr](https://github.com/advisories/GHSA-5554-xpxf-j3jr) | `>=8.0.0-rc0 <8.24.10` |
| Baseline | mongoose | 8.16.4 | Yes | moderate | [GHSA-5cx5-32j5-vrmm](https://github.com/advisories/GHSA-5cx5-32j5-vrmm) | `>=8.0.0-0 <8.24.14` |
| Baseline | next -> postcss -> nanoid | 3.3.11 | Yes | high | [GHSA-28wg-ghj8-5hjv](https://github.com/advisories/GHSA-28wg-ghj8-5hjv) | `<3.3.16` |
| Baseline | next -> postcss -> nanoid | 3.3.11 | Yes | high | [GHSA-2v37-7h3g-55p8](https://github.com/advisories/GHSA-2v37-7h3g-55p8) | `<3.3.18` |
| Baseline | next -> postcss -> nanoid | 3.3.11 | Yes | high | [GHSA-xwg4-73v4-xw9w](https://github.com/advisories/GHSA-xwg4-73v4-xw9w) | `<3.3.12` |
| Baseline | next-auth | 4.24.11 | Yes | moderate | [GHSA-5jpx-9hw9-2fx4](https://github.com/advisories/GHSA-5jpx-9hw9-2fx4) | `<4.24.12` |
| Baseline | next-auth | 4.24.11 | Yes | critical | [GHSA-7rqj-j65f-68wh](https://github.com/advisories/GHSA-7rqj-j65f-68wh) | `>=4.10.3 <4.24.15` |
| Baseline | next-auth | 4.24.11 | Yes | high | [GHSA-xmf8-cvqr-rfgj](https://github.com/advisories/GHSA-xmf8-cvqr-rfgj) | `>=4.0.6 <=4.24.14` |
| Baseline | next-auth | 4.24.11 | Yes | moderate | [GHSA-x445-f3h2-j279](https://github.com/advisories/GHSA-x445-f3h2-j279) | `<=4.24.14` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-mm7p-fcc7-pg87](https://github.com/advisories/GHSA-mm7p-fcc7-pg87) | `<7.0.7` |
| Baseline | nodemailer | 6.10.1 | Yes | low | [GHSA-c7w3-x93f-qmm8](https://github.com/advisories/GHSA-c7w3-x93f-qmm8) | `<8.0.4` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-vvjj-xcjg-gr5g](https://github.com/advisories/GHSA-vvjj-xcjg-gr5g) | `<=8.0.4` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-268h-hp4c-crq3](https://github.com/advisories/GHSA-268h-hp4c-crq3) | `<=8.0.8` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-wqvq-jvpq-h66f](https://github.com/advisories/GHSA-wqvq-jvpq-h66f) | `<=8.0.8` |
| Baseline | nodemailer | 6.10.1 | Yes | high | [GHSA-rcmh-qjqh-p98v](https://github.com/advisories/GHSA-rcmh-qjqh-p98v) | `>=3.0.0 <=7.0.10` |
| Baseline | nodemailer | 6.10.1 | Yes | high | [GHSA-p6gq-j5cr-w38f](https://github.com/advisories/GHSA-p6gq-j5cr-w38f) | `<=9.0.0` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-8m3c-c648-2xjj](https://github.com/advisories/GHSA-8m3c-c648-2xjj) | `<=9.1.0` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-wmmp-3585-3rmp](https://github.com/advisories/GHSA-wmmp-3585-3rmp) | `<9.1.0` |
| Baseline | nodemailer | 6.10.1 | Yes | high | [GHSA-2x7j-588g-ccc2](https://github.com/advisories/GHSA-2x7j-588g-ccc2) | `<9.1.0` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-cc9r-2j5m-2m83](https://github.com/advisories/GHSA-cc9r-2j5m-2m83) | `>=6.9.16 <9.1.0` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-6vj9-mwq6-2f5v](https://github.com/advisories/GHSA-6vj9-mwq6-2f5v) | `>=5.0.0 <10.0.2` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-8vvx-rff5-p5rq](https://github.com/advisories/GHSA-8vvx-rff5-p5rq) | `<10.0.2` |
| Baseline | nodemailer | 6.10.1 | Yes | high | [GHSA-v53p-9fqp-m79j](https://github.com/advisories/GHSA-v53p-9fqp-m79j) | `<=10.0.5` |
| Baseline | nodemailer | 6.10.1 | Yes | high | [GHSA-r7g4-qg5f-qqm2](https://github.com/advisories/GHSA-r7g4-qg5f-qqm2) | `<=8.0.7` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-39m8-27wv-hr27](https://github.com/advisories/GHSA-39m8-27wv-hr27) | `>=3.0.0 <=10.0.9` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-8c8m-p3m8-cjg8](https://github.com/advisories/GHSA-8c8m-p3m8-cjg8) | `>=3.0.0 <10.1.4` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-m943-m63m-w62w](https://github.com/advisories/GHSA-m943-m63m-w62w) | `>=3.0.0 <10.1.4` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-85x2-q946-cp5h](https://github.com/advisories/GHSA-85x2-q946-cp5h) | `>=3.0.0 <10.1.4` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-4ffr-jq9g-5ffx](https://github.com/advisories/GHSA-4ffr-jq9g-5ffx) | `>=3.0.0 <=10.0.12` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-g73g-hqqh-jr95](https://github.com/advisories/GHSA-g73g-hqqh-jr95) | `>=3.0.0 <=10.0.12` |
| Baseline | nodemailer | 6.10.1 | Yes | moderate | [GHSA-4g23-2xm8-66gc](https://github.com/advisories/GHSA-4g23-2xm8-66gc) | `>=3.0.0 <=10.0.9` |
| Baseline | next-pwa -> globby -> fast-glob -> micromatch -> picomatch | 2.3.1 | Yes | moderate | [GHSA-3v7f-55p6-f55p](https://github.com/advisories/GHSA-3v7f-55p6-f55p) | `<2.3.2` |
| Baseline | next-pwa -> globby -> fast-glob -> micromatch -> picomatch | 2.3.1 | Yes | high | [GHSA-c2c7-rcm5-vvqj](https://github.com/advisories/GHSA-c2c7-rcm5-vvqj) | `<2.3.2` |
| Baseline | eslint-config-next -> eslint-import-resolver-typescript -> tinyglobby -> picomatch | 4.0.3 | No | moderate | [GHSA-3v7f-55p6-f55p](https://github.com/advisories/GHSA-3v7f-55p6-f55p) | `>=4.0.0 <4.0.4` |
| Baseline | eslint-config-next -> eslint-import-resolver-typescript -> tinyglobby -> picomatch | 4.0.3 | No | high | [GHSA-c2c7-rcm5-vvqj](https://github.com/advisories/GHSA-c2c7-rcm5-vvqj) | `>=4.0.0 <4.0.4` |
| Baseline | next -> postcss | 8.4.31 | Yes | moderate | [GHSA-qx2v-qp2m-jg93](https://github.com/advisories/GHSA-qx2v-qp2m-jg93) | `<8.5.10` |
| Baseline | next -> postcss | 8.4.31 | Yes | high | [GHSA-6g55-p6wh-862q](https://github.com/advisories/GHSA-6g55-p6wh-862q) | `<=8.5.11` |
| Baseline | next -> postcss | 8.4.31 | Yes | moderate | [GHSA-fxqj-rqcc-2cmp](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) | `<=8.5.22` |
| Baseline | next -> postcss | 8.4.31 | Yes | high | [GHSA-r28c-9q8g-f849](https://github.com/advisories/GHSA-r28c-9q8g-f849) | `<=8.5.17` |
| Baseline | @tailwindcss/postcss -> postcss | 8.5.6 | No | moderate | [GHSA-qx2v-qp2m-jg93](https://github.com/advisories/GHSA-qx2v-qp2m-jg93) | `<8.5.10` |
| Baseline | @tailwindcss/postcss -> postcss | 8.5.6 | No | high | [GHSA-6g55-p6wh-862q](https://github.com/advisories/GHSA-6g55-p6wh-862q) | `<=8.5.11` |
| Baseline | @tailwindcss/postcss -> postcss | 8.5.6 | No | moderate | [GHSA-fxqj-rqcc-2cmp](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) | `<=8.5.22` |
| Baseline | @tailwindcss/postcss -> postcss | 8.5.6 | No | high | [GHSA-r28c-9q8g-f849](https://github.com/advisories/GHSA-r28c-9q8g-f849) | `<=8.5.17` |
| Baseline | next-auth -> preact | 10.26.9 | Yes | high | [GHSA-36hm-qxxp-pg3m](https://github.com/advisories/GHSA-36hm-qxxp-pg3m) | `>=10.26.5 <10.26.10` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> rollup | 2.79.2 | Yes | high | [GHSA-mw96-cpmx-2vgc](https://github.com/advisories/GHSA-mw96-cpmx-2vgc) | `<2.80.0` |
| Baseline | next-pwa -> babel-loader -> @babel/core -> semver | 6.3.1 | Yes | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=6.0.0 <6.3.2` |
| Baseline | next-pwa -> babel-loader -> @babel/core -> @babel/helper-compilation-targets -> semver | 6.3.1 | Yes | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=6.0.0 <6.3.2` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @babel/preset-env -> @babel/plugin-transform-class-properties -> @babel/helper-create-class-features-plugin -> semver | 6.3.1 | Yes | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=6.0.0 <6.3.2` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @babel/preset-env -> @babel/plugin-syntax-unicode-sets-regex -> @babel/helper-create-regexp-features-plugin -> semver | 6.3.1 | Yes | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=6.0.0 <6.3.2` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @babel/preset-env -> semver | 6.3.1 | Yes | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=6.0.0 <6.3.2` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> @babel/preset-env -> babel-plugin-polyfill-corejs2 -> semver | 6.3.1 | Yes | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=6.0.0 <6.3.2` |
| Baseline | eslint-config-next -> eslint-plugin-import -> semver | 6.3.1 | No | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=6.0.0 <6.3.2` |
| Baseline | eslint-config-next -> eslint-plugin-react -> semver | 6.3.1 | No | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=6.0.0 <6.3.2` |
| Baseline | next-pwa -> babel-loader -> make-dir -> semver | 6.3.1 | Yes | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=6.0.0 <6.3.2` |
| Baseline | next -> sharp -> semver | 7.7.2 | Yes | moderate | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) | `>=7.0.0 <7.8.6` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> rollup-plugin-terser -> serialize-javascript | 4.0.0 | Yes | high | [GHSA-5c6j-r48x-rmvq](https://github.com/advisories/GHSA-5c6j-r48x-rmvq) | `<=7.0.2` |
| Baseline | next-pwa -> workbox-webpack-plugin -> workbox-build -> rollup-plugin-terser -> serialize-javascript | 4.0.0 | Yes | low | [GHSA-m5mm-p8h7-m29v](https://github.com/advisories/GHSA-m5mm-p8h7-m29v) | `<7.1.3` |
| Baseline | next-pwa -> terser-webpack-plugin -> serialize-javascript | 6.0.2 | Yes | high | [GHSA-5c6j-r48x-rmvq](https://github.com/advisories/GHSA-5c6j-r48x-rmvq) | `<=7.0.2` |
| Baseline | next-pwa -> terser-webpack-plugin -> serialize-javascript | 6.0.2 | Yes | moderate | [GHSA-qj8w-gfj5-8c6v](https://github.com/advisories/GHSA-qj8w-gfj5-8c6v) | `>=5.0.0 <7.0.5` |
| Baseline | next-pwa -> terser-webpack-plugin -> serialize-javascript | 6.0.2 | Yes | low | [GHSA-m5mm-p8h7-m29v](https://github.com/advisories/GHSA-m5mm-p8h7-m29v) | `<7.1.3` |
| Baseline | next -> sharp | 0.34.3 | Yes | high | [GHSA-f88m-g3jw-g9cj](https://github.com/advisories/GHSA-f88m-g3jw-g9cj) | `<0.35.0` |
| Baseline | next -> sharp | 0.34.3 | Yes | high | [GHSA-rgj7-g3m4-5g8c](https://github.com/advisories/GHSA-rgj7-g3m4-5g8c) | `<0.35.4` |
| Baseline | next -> sharp | 0.34.3 | Yes | high | [GHSA-wq5f-xc86-pv6w](https://github.com/advisories/GHSA-wq5f-xc86-pv6w) | `<0.35.5` |
| Baseline | socket.io -> socket.io-parser | 4.2.4 | Yes | high | [GHSA-677m-j7p3-52f9](https://github.com/advisories/GHSA-677m-j7p3-52f9) | `>=4.0.0 <4.2.6` |
| Baseline | socket.io -> socket.io-parser | 4.2.4 | Yes | high | [GHSA-2m8v-j782-fhvr](https://github.com/advisories/GHSA-2m8v-j782-fhvr) | `>=4.0.0 <4.2.7` |
| Baseline | next -> postcss -> source-map-js | 1.2.1 | Yes | high | [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) | `>=1.0.0 <1.2.2` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-34x7-hfp2-rc4v](https://github.com/advisories/GHSA-34x7-hfp2-rc4v) | `<7.5.7` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-8qq5-rm4j-mr97](https://github.com/advisories/GHSA-8qq5-rm4j-mr97) | `<=7.5.2` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-83g3-92jg-28cx](https://github.com/advisories/GHSA-83g3-92jg-28cx) | `<7.5.8` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-qffp-2rhf-9h96](https://github.com/advisories/GHSA-qffp-2rhf-9h96) | `<=7.5.9` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-9ppj-qmqm-q256](https://github.com/advisories/GHSA-9ppj-qmqm-q256) | `<=7.5.10` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-r6q2-hw4h-h46w](https://github.com/advisories/GHSA-r6q2-hw4h-h46w) | `<=7.5.3` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-vmf3-w455-68vh](https://github.com/advisories/GHSA-vmf3-w455-68vh) | `<=7.5.15` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-w8wr-v893-vjvp](https://github.com/advisories/GHSA-w8wr-v893-vjvp) | `<=7.5.17` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | critical | [GHSA-23hp-3jrh-7fpw](https://github.com/advisories/GHSA-23hp-3jrh-7fpw) | `<=7.5.18` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-8x88-c5mf-7j5w](https://github.com/advisories/GHSA-8x88-c5mf-7j5w) | `<=7.5.17` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-gvwx-54wh-qm9j](https://github.com/advisories/GHSA-gvwx-54wh-qm9j) | `<=7.5.16` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-r292-9mhp-454m](https://github.com/advisories/GHSA-r292-9mhp-454m) | `<=7.5.20` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-mhqm-9wj8-w7r4](https://github.com/advisories/GHSA-mhqm-9wj8-w7r4) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-hqgx-p3r3-2cfg](https://github.com/advisories/GHSA-hqgx-p3r3-2cfg) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-gvrf-jx37-rjv5](https://github.com/advisories/GHSA-gvrf-jx37-rjv5) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-wpwg-r92p-fjjh](https://github.com/advisories/GHSA-wpwg-r92p-fjjh) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-qv2w-fc3h-pm27](https://github.com/advisories/GHSA-qv2w-fc3h-pm27) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-p96f-8xj2-g85p](https://github.com/advisories/GHSA-p96f-8xj2-g85p) | `>=7.0.0 <8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-mpg7-vg3p-wc3m](https://github.com/advisories/GHSA-mpg7-vg3p-wc3m) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-ffhw-4r4q-5cwv](https://github.com/advisories/GHSA-ffhw-4r4q-5cwv) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-7c32-79xj-j3jp](https://github.com/advisories/GHSA-7c32-79xj-j3jp) | `<8.0.2` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-ph3c-p786-j4rp](https://github.com/advisories/GHSA-ph3c-p786-j4rp) | `>=7.0.0 <7.5.24` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-xm6h-2993-3ch9](https://github.com/advisories/GHSA-xm6h-2993-3ch9) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-9hmx-4f52-v64x](https://github.com/advisories/GHSA-9hmx-4f52-v64x) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-5qxq-cgm8-6j7r](https://github.com/advisories/GHSA-5qxq-cgm8-6j7r) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-343g-5v7x-x325](https://github.com/advisories/GHSA-343g-5v7x-x325) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | high | [GHSA-9239-v992-p74f](https://github.com/advisories/GHSA-9239-v992-p74f) | `<8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | low | [GHSA-hjrx-998g-jwmr](https://github.com/advisories/GHSA-hjrx-998g-jwmr) | `<8.1.1` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | low | [GHSA-9pfw-68pj-348w](https://github.com/advisories/GHSA-9pfw-68pj-348w) | `<=8.1.2` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | low | [GHSA-2h56-6pjq-xv8m](https://github.com/advisories/GHSA-2h56-6pjq-xv8m) | `<=8.1.5` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-5vw7-xqq4-x9hg](https://github.com/advisories/GHSA-5vw7-xqq4-x9hg) | `>=7.0.0 <8.1.4` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-5mp5-f8vr-fwgg](https://github.com/advisories/GHSA-5mp5-f8vr-fwgg) | `<=8.0.3` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-qm2x-gh7j-rqqf](https://github.com/advisories/GHSA-qm2x-gh7j-rqqf) | `<=8.0.2` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-8282-h5g3-523j](https://github.com/advisories/GHSA-8282-h5g3-523j) | `<=8.0.4` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-844h-fxvq-x544](https://github.com/advisories/GHSA-844h-fxvq-x544) | `<=8.0.4` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-p4w4-63wp-74wq](https://github.com/advisories/GHSA-p4w4-63wp-74wq) | `<=8.0.4` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | moderate | [GHSA-fv35-hr65-fh5c](https://github.com/advisories/GHSA-fv35-hr65-fh5c) | `>=6.1.9 <8.0.0` |
| Baseline | @tailwindcss/postcss -> @tailwindcss/oxide -> tar | 7.4.3 | No | low | [GHSA-q375-c72j-q2hj](https://github.com/advisories/GHSA-q375-c72j-q2hj) | `<=8.2.0` |
| Baseline | next-pwa -> terser-webpack-plugin -> terser | 5.43.1 | Yes | moderate | [GHSA-6jpm-p5cq-9q44](https://github.com/advisories/GHSA-6jpm-p5cq-9q44) | `>=5.0.0 <5.51.3` |
| Baseline | next-auth -> uuid | 8.3.2 | Yes | moderate | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) | `<11.1.1` |
| Baseline | next-pwa -> babel-loader -> webpack | 5.100.2 | Yes | low | [GHSA-8fgc-7cc6-rx7x](https://github.com/advisories/GHSA-8fgc-7cc6-rx7x) | `>=5.49.0 <=5.104.0` |
| Baseline | next-pwa -> babel-loader -> webpack | 5.100.2 | Yes | low | [GHSA-38r7-794h-5758](https://github.com/advisories/GHSA-38r7-794h-5758) | `>=5.49.0 <5.104.0` |
| Baseline | socket.io -> engine.io -> ws | 8.17.1 | Yes | moderate | [GHSA-58qx-3vcg-4xpx](https://github.com/advisories/GHSA-58qx-3vcg-4xpx) | `>=8.0.0 <8.20.1` |
| Baseline | socket.io -> engine.io -> ws | 8.17.1 | Yes | high | [GHSA-96hv-2xvq-fx4p](https://github.com/advisories/GHSA-96hv-2xvq-fx4p) | `>=8.0.0 <8.21.0` |
| Baseline | socket.io -> engine.io -> ws | 8.17.1 | Yes | high | [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) | `>=8.0.0 <8.23.0` |
| Baseline | socket.io -> engine.io -> ws | 8.17.1 | Yes | high | [GHSA-rx28-c24h-x234](https://github.com/advisories/GHSA-rx28-c24h-x234) | `>=8.0.0 <8.23.2` |
| Baseline | socket.io -> engine.io -> ws | 8.17.1 | Yes | high | [GHSA-w7p6-25gg-jppr](https://github.com/advisories/GHSA-w7p6-25gg-jppr) | `>=8.0.0 <8.23.2` |
| Baseline | socket.io -> engine.io -> ws | 8.17.1 | Yes | high | [GHSA-8862-65x6-997w](https://github.com/advisories/GHSA-8862-65x6-997w) | `>=8.0.0 <8.23.4` |
| Baseline | socket.io -> engine.io -> ws | 8.17.1 | Yes | high | [GHSA-25qv-j4h4-x525](https://github.com/advisories/GHSA-25qv-j4h4-x525) | `>=8.0.0 <8.23.4` |
| Baseline | zod | 4.0.8 | Yes | high | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | `<4.6.6` |
