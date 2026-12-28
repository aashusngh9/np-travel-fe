import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// The spec is in the API repo, which is next to this one in development but absent from the image build.
const SPEC = '../airfare-app/docs/product-spec.md';

it.runIf(existsSync(SPEC))('has every website test the product spec names', () => {
  const tests = ['app.test.jsx', 'lib.test.js'].map((f) => readFileSync(`src/test/${f}`, 'utf8')).join('');
  const rules = readFileSync(SPEC, 'utf8').split('\n').filter((line) => /^\| [A-Z]+-\d+ \|.*\|.*\|$/.test(line));
  const named = rules.flatMap((line) => [...line.split('|').at(-2).matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  expect(named.length).toBeGreaterThan(5);
  expect(named.filter((name) => !tests.includes(`it('${name}'`))).toEqual([]);
});
