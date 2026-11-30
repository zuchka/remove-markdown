import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import removeMd from 'remove-markdown';
import removeMdFromPortableEsm from 'remove-markdown/index.mjs';

import { projectRoot, run } from './helpers/package-fixture.mjs';

const require = createRequire(import.meta.url);

test('CommonJS and ESM expose the same function', async () => {
  const commonJs = require('remove-markdown');
  const dynamicImport = await import('remove-markdown');
  const portableDynamicImport = await import('remove-markdown/index.mjs');

  assert.strictEqual(removeMd, commonJs);
  assert.strictEqual(dynamicImport.default, commonJs);
  assert.strictEqual(portableDynamicImport.default, removeMdFromPortableEsm);
  assert.equal(removeMd('# Heading'), 'Heading');
  assert.equal(removeMdFromPortableEsm('# Heading'), 'Heading');
});

test('the portable ESM implementation matches the CommonJS implementation', () => {
  const commonJs = require('remove-markdown');
  const cases = [
    ['**bold** and _italic_', undefined],
    ['[link](https://example.com)', { replaceLinksWithURL: true }],
    ['![alt](image.png)', { useImgAltText: false }],
    ['<span>kept</span><em>removed</em>', { htmlTagsToSkip: ['span'] }],
    ['import { A, B as C, } from "pkg"; \t\r\n \r\n# Text', { stripMdxImports: true }],
    ['import A from "pkg";\n\n- import "data"', { stripMdxImports: true }],
    ['import { A, B } from "pkg";\n\n# Text', { stripMdxImports: false }],
  ];

  for (const [markdown, options] of cases) {
    assert.equal(
      removeMdFromPortableEsm(markdown, options),
      commonJs(markdown, options),
    );
  }
});

test('both entry points keep image descriptions separate from surrounding links', () => {
  const labels = [
    ['Lake', 'Lake'], ['', ''], ['**deep** lake', 'deep lake'],
    ['a [b [c]]', 'a [b [c]]'], ['[map](page) and ![key](icon)', 'map and key'],
  ];
  const sources = ['pic', '', 'a(b(c)d).png', '<a)b.png>', 'pic "caption ) here"'];
  for (const convert of [require('remove-markdown'), removeMdFromPortableEsm]) {
    for (const [label, visibleText] of labels) {
      for (const source of sources) {
        const markdown = `[Read](docs) ![${label}](${source}) [Home](root)`;
        for (const separator of [': ', ' → ']) {
          for (const useImgAltText of [true, false]) {
            for (const replaceLinksWithURL of [true, false]) {
              const options = { separateLinksAndTexts: separator, useImgAltText, replaceLinksWithURL };
              const expected = `Read${separator}docs ${useImgAltText ? visibleText : ''} Home${separator}root`;
              assert.equal(convert(markdown, options), expected, JSON.stringify({ markdown, options }));
            }
          }
        }
      }
    }
  }
});

test('the generated ESM implementation is synchronized with index.js', () => {
  run(process.execPath, ['scripts/build-esm.mjs', '--check'], projectRoot);
});
