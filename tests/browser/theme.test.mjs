import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { darkQuery, preference, themeKey, themeScript } from '../../components/theme/theme.js';

for (const dark of [false, true]) {
  test('first paint matches preference with system dark = ' + dark, () => {
    for (const saved of ['light', 'dark', 'system', null, 'invalid', 'blocked']) {
      const dataset = {};
      let key;
      runInNewContext(themeScript, {
        document: { documentElement: { dataset } },
        localStorage: { getItem(name) {
          key = name;
          if (saved === 'blocked') throw Error('storage unavailable');
          return saved;
        } },
        matchMedia(query) {
          assert.equal(query, darkQuery);
          return { matches: dark };
        }
      });
      assert.equal(key, themeKey);
      const expected = ['light', 'dark'].includes(saved) ? saved : 'system';
      assert.equal(preference(saved), expected);
      assert.equal(dataset.theme, expected === 'system' ? (dark ? 'dark' : 'light') : expected);
    }
  });
}

function luminance(hex) {
  const rgb = hex.length === 3 ? [...hex].map(c => c + c) : hex.match(/../g);
  return rgb.reduce((total, component, index) => {
    const value = parseInt(component, 16) / 255;
    const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    return total + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}

test('foundation foreground and background contrast in both themes', () => {
  const css = readFileSync(new URL('../../app/styles/tokens.css', import.meta.url), 'utf8');
  const colors = {};
  const blocks = css.match(/:root(?:\[data-theme="dark"\])? \{[^}]*\}/g);
  assert.ok(blocks[1].includes('data-theme="dark"'));
  for (const block of blocks.slice(0, 2)) {
    for (const [, name, hex] of block.matchAll(/--([\w-]+): #([\da-f]+);/gi)) colors[name] = luminance(hex);
    const check = (a, b, target = 4.5) => {
      const ratio = (Math.max(colors[a], colors[b]) + 0.05) / (Math.min(colors[a], colors[b]) + 0.05);
      assert.ok(ratio >= target, [a, b, ratio].join(' '));
    };
    for (const surface of ['canvas', 'surface', 'surface-secondary', 'elevated']) {
      for (const text of ['content', 'heading', 'secondary', 'muted', 'accent']) check(text, surface);
      check('focus', surface, 3);
      check('control-border', surface, 3);
    }
    for (const action of ['brand', 'brand-hover', 'brand-pressed']) check('on-brand', action);
    for (const status of ['info', 'success', 'warning', 'danger']) check(status, status + '-soft');
    check('accent', 'selected');
    check('accent', 'selected-hover');
  }
});
