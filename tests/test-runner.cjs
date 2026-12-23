'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {spawnSync} = require('node:child_process');

function isolated(t, body) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'meridian runner '));
  t.after(() => fs.rmSync(base, {recursive:true, force:true}));
  fs.mkdirSync(path.join(base,'tools'));
  fs.mkdirSync(path.join(base,'tests'));
  fs.copyFileSync(path.resolve(__dirname,'../tools/test.cjs'),path.join(base,'tools/test.cjs'));
  if (body !== null) fs.writeFileSync(path.join(base,'tests/example.cjs'),body);
  const env = {...process.env};
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath,['tools/test.cjs'],{env,cwd:base,encoding:'utf8',timeout:30000});
  assert.ifError(result.error);
  return result;
}

test('Packaging | an empty discovery result must fail',t=>{
  const r=isolated(t,null);
  assert.equal(r.status,1);
  assert.match(r.stderr,/No MERIDIAN tests/);
});
test('Packaging | a file with no test declarations cannot pass on its own',t=>{
  const r=isolated(t,'// placeholder');
  assert.equal(r.status,1);
  assert.match(r.stderr,/No passing tests/);
});
test('Packaging | an assertion failure propagates even if another test passes',t=>{
  const r=isolated(t,"const {test}=require('node:test');test('pass',()=>{});test('fail',()=>{throw Error('fixture failure')})");
  assert.equal(r.status,1);
  assert.match(r.stdout,/fixture failure/);
});
test('Packaging | actual tests run from a path with spaces',t=>{
  const r=isolated(t,"require('node:test').test('actual test',()=>{})");
  assert.equal(r.status,0,r.stderr);
  assert.match(r.stdout,/actual test/);
});
test('Packaging | only source declares the developer test entry point',()=>{
  const pkg=JSON.parse(fs.readFileSync(path.join(process.env.MERIDIAN_TEST_APP || path.resolve(__dirname,'../app'), 'package.json')));
  if(process.env.MERIDIAN_TEST_APP)assert.equal(pkg.scripts,undefined);
  else assert.equal(pkg.scripts.test,'node ../tools/test.cjs');
});
