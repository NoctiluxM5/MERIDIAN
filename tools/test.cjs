'use strict';
// Source-only runner. The Windows distribution intentionally omits development scripts.
const fs = require('node:fs');
const path = require('node:path');
const {run} = require('node:test');
const {spec} = require('node:test/reporters');
const {pipeline} = require('node:stream/promises');

process.exitCode = 1;
async function main() {
  const dir = path.resolve(__dirname, '../tests');
  const files = fs.readdirSync(dir, {withFileTypes:true})
    .filter(entry => entry.isFile() && entry.name.endsWith('.cjs'))
    .map(entry => path.join(dir, entry.name)).sort();
  if (!files.length) throw Error('No MERIDIAN tests found in tests/ · 没有找到测试文件');
  // Node treats a file without test() calls as a successful file-level subtest.
  // Require a real passing test in each file, as well as the aggregate result.
  const pending = new Set(files);
  let complete = false;
  const stream = run({files});
  stream.on('test:summary', summary => {
    if (summary.file) {
      if (summary.counts.passed > 0) pending.delete(path.resolve(summary.file));
    } else {
      complete = summary.success && summary.counts.passed > 0;
    }
  });
  await pipeline(stream.compose(spec), process.stdout);
  if (pending.size) throw Error('No passing tests · 没有通过的用例 — ' +
    Array.from(pending, file => path.basename(file)).join(', '));
  if (!complete) throw Error('Test run incomplete or failed · 测试未完成或有失败项');
  process.exitCode = 0;
}
main().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
