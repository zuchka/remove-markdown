import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

import removeMdEsm from '../index.mjs';

const entryCjs = fileURLToPath(new URL('../index.js', import.meta.url));
const entryEsmUrl = pathToFileURL(fileURLToPath(new URL('../index.mjs', import.meta.url))).href;

// Measure linear scaling (N -> 4N) in an isolated child process.
// Taking the minimum of 5 runs filters OS/GC jitter; linear code grows ~4x
// while quadratic grows ~16x and cubic grows ~64x.
const worker = `
  const { performance } = require('node:perf_hooks');
  const removeMd = require(process.argv[1]);
  const name = process.argv[2];
  const smallN = Number(process.argv[3]);
  const largeN = smallN * 4;
  const tick = String.fromCharCode(96);
  const staircase = (n, fn) => {
    const k = Math.max(4, Math.floor(Math.sqrt(2 * n)));
    return Array.from({ length: k }, (_, i) => fn(k - i)).join('');
  };
  const builders = {
    atxHeaderSpaces: n => ['# ' + ' '.repeat(n) + 'x'],
    // Regression guards for stripAtxHeaders (must not regress to O(n^2) on no-space # lines).
    atxNoSpaceHash: n => ['#a\\n'.repeat(n)],
    atxEmptyHashLines: n => ['#\\n'.repeat(n)],
    atxSevenHashes: n => ['#######\\n'.repeat(n)],
    plainNewlines: n => ['x' + '\\n'.repeat(n)],
    plainCrlf: n => ['x' + '\\r\\n'.repeat(n)],
    pureWhitespace: n => [' \\n'.repeat(n)],
    pureWhitespaceBullet: n => [' \\n'.repeat(n), { listUnicodeChar: '•' }],
    pureWhitespaceMarker: n => [' \\n'.repeat(n) + '-#'],
    emailAsterisks: n => ['x' + '*'.repeat(n)],
    emailUnderscores: n => ['x ' + '_'.repeat(n)],
    singleLineBackticksGfmOff: n => ['x' + tick.repeat(n), { gfm: false }],
    alternatingAsterisks: n => ['**a '.repeat(n)],
    alternatingUnderscores: n => [' _a'.repeat(n)],
    descendingAsterisks: n => [staircase(n, len => '*'.repeat(len) + 'a ')],
    descendingUnderscores: n => [staircase(n, len => ' ' + '_'.repeat(len) + 'a')],
    descendingBackticks: n => [staircase(n, len => tick.repeat(len + 2) + 'a')],
    emailBackticks: n => ['x' + tick.repeat(n)],
    emailTildes: n => ['x' + '~'.repeat(n)],
    alternatingBackticks: n => [tick.repeat(3).concat('a').repeat(n)],
    alternatingBackticksFence: n => [tick.repeat(3).concat('a').repeat(n) + '\\n'],
    alternatingBackticksFour: n => [tick.repeat(4) + tick.repeat(3).concat('a').repeat(n)],
    alternatingTildes: n => ['~~~a'.repeat(n)],
    prefixTildeBypass: n => ['~~~\\n' + '~~~a'.repeat(n)],
    prefixBacktickBypass: n => [tick.repeat(3) + '\\n' + tick.repeat(3) + tick.repeat(3).concat('a').repeat(n)],
    autolinkDistinctBackticks: n => [staircase(n, len => tick.repeat(len) + ' ') + '<https://a>'],
    autolinkFenceInfoTick: n => [tick.repeat(n) + ' ' + 'a'.repeat(n) + tick + '<https://a>'],
    emailBrackets: n => ['x' + '['.repeat(n)],
    alternatingBrackets: n => ['[a'.repeat(n)],
    multilineUnclosedLinks: n => ['[a](b\\n'.repeat(n)],
    alternatingImages: n => ['!['.repeat(n)],
    unclosedImages: n => ['![a](b'.repeat(n)],
    alternatingFootnotes: n => ['[^'.repeat(n)],
    footnotesColonsNonFinal: n => ['[^a]: '.repeat(n) + '\\n'],
    prefixLinkBypass: n => ['[x](y)' + '[a'.repeat(n)],
    prefixImageBypass: n => ['![x](y)' + '![a'.repeat(n)],
    prefixFootnoteBypass: n => ['[^x]' + '[^a'.repeat(n)],
    prefixRefDefBypass: n => ['foo]: ' + '[a'.repeat(n)],
    htmlAngles: n => ['<'.repeat(n)],
    htmlAlternating: n => ['<a'.repeat(n)],
    htmlSkipRepeated: n => ['<b '.repeat(n) + '>', { htmlTagsToSkip: ['b'] }],
    abbrRepeated: n => ['*['.repeat(n), { abbr: true }],
    abbrWithColons: n => ['*[]:'.repeat(n), { abbr: true }],
    separatedLinksUnclosed: n => ['[a'.repeat(n) + '](b', { separateLinksAndTexts: ': ' }],
    unclosedImagesSeparated: n => ['![a](b'.repeat(n), { separateLinksAndTexts: ': ' }],
  };
  const build = builders[name];
  function minMs(n) {
    const [input, options] = build(n);
    removeMd(input, options ? { ...options } : undefined); // warmup
    let best = Infinity;
    for (let i = 0; i < 5; i++) {
      const start = performance.now();
      removeMd(input, options ? { ...options } : undefined);
      const elapsed = performance.now() - start;
      if (elapsed < best) best = elapsed;
    }
    return best;
  }
  const smallMs = minMs(smallN);
  const largeMs = minMs(largeN);
  process.stdout.write(JSON.stringify({ smallMs, largeMs }));
`;

const scalingCases = [
  ['atxHeaderSpaces', 7500],
  ['atxNoSpaceHash', 10000],
  ['atxEmptyHashLines', 10000],
  ['atxSevenHashes', 5000],
  ['plainNewlines', 15000],
  ['plainCrlf', 7500],
  ['pureWhitespace', 7500],
  ['pureWhitespaceBullet', 7500],
  ['pureWhitespaceMarker', 7500],
  ['emailAsterisks', 15000],
  ['emailUnderscores', 15000],
  ['singleLineBackticksGfmOff', 15000],
  ['alternatingAsterisks', 5000],
  ['alternatingUnderscores', 5000],
  ['descendingAsterisks', 15000],
  ['descendingUnderscores', 15000],
  ['descendingBackticks', 15000],
  ['emailBackticks', 15000],
  ['emailTildes', 15000],
  ['alternatingBackticks', 5000],
  ['alternatingBackticksFence', 5000],
  ['alternatingBackticksFour', 5000],
  ['alternatingTildes', 5000],
  ['prefixTildeBypass', 5000],
  ['prefixBacktickBypass', 5000],
  ['autolinkDistinctBackticks', 20000],
  ['autolinkFenceInfoTick', 5000],
  ['emailBrackets', 15000],
  ['alternatingBrackets', 7500],
  ['multilineUnclosedLinks', 5000],
  ['alternatingImages', 7500],
  ['unclosedImages', 5000],
  ['alternatingFootnotes', 7500],
  ['footnotesColonsNonFinal', 7500],
  ['prefixLinkBypass', 7500],
  ['prefixImageBypass', 7500],
  ['prefixFootnoteBypass', 7500],
  ['prefixRefDefBypass', 7500],
  ['htmlAngles', 15000],
  ['htmlAlternating', 7500],
  ['htmlSkipRepeated', 7500],
  ['abbrRepeated', 7500],
  ['abbrWithColons', 5000],
  ['separatedLinksUnclosed', 7500],
  ['unclosedImagesSeparated', 5000],
];

for (const [name, smallN] of scalingCases) {
  test(`${name} scales linearly from ${smallN} to ${smallN * 4}`, () => {
    const result = spawnSync(process.execPath, ['-e', worker, entryCjs, name, String(smallN)], {
      encoding: 'utf8',
      timeout: 5000,
    });

    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    const { smallMs, largeMs } = JSON.parse(result.stdout);
    assert.ok(Number.isFinite(smallMs) && Number.isFinite(largeMs));
    const maxAllowed = Math.max(smallMs * 8, 15);
    assert.ok(
      largeMs <= maxAllowed && largeMs < 1000,
      `${name}: 4x input grew from ${smallMs.toFixed(2)} ms to ${largeMs.toFixed(2)} ms (limit ${maxAllowed.toFixed(2)} ms)`,
    );
  });
}

test('portable ESM entry handles adversarial header and newline inputs in bounded time', () => {
  const esmScript = `
    import { performance } from 'node:perf_hooks';
    import removeMd from ${JSON.stringify(entryEsmUrl)};
    const start = performance.now();
    removeMd('# ' + ' '.repeat(30000) + 'x');
    removeMd('x' + '\\n'.repeat(60000));
    removeMd('x' + '*'.repeat(60000));
    removeMd(' _a'.repeat(20000));
    removeMd('[x](y)' + '[a'.repeat(30000));
    process.stdout.write(String(performance.now() - start));
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', esmScript], {
    encoding: 'utf8',
    timeout: 5000,
  });

  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const duration = Number(result.stdout);
  assert.ok(Number.isFinite(duration) && duration < 1000, `ESM bundle took ${duration.toFixed(1)} ms`);
});

test('long runs of characters are handled without arbitrary truncation', () => {
  const banner = '#'.repeat(120);
  assert.equal(removeMdEsm('```\n' + banner + '\n```'), banner);
  assert.equal(removeMdEsm('x' + '\n'.repeat(60000)), 'x' + '\n'.repeat(60000));
  assert.equal(removeMdEsm('x' + '*'.repeat(101)), 'x*');
  assert.equal(removeMdEsm('x' + '*'.repeat(100)), 'x**');
  assert.equal(removeMdEsm('x ' + '_'.repeat(101)), 'x _');
  assert.equal(removeMdEsm('x ' + '_'.repeat(100)), 'x __');
  assert.equal(removeMdEsm('x ' + '>'.repeat(120)), 'x ' + '>'.repeat(120));
  assert.equal(removeMdEsm('x ' + '('.repeat(120)), 'x ' + '('.repeat(120));
});
