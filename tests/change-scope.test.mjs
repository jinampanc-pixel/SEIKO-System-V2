import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {plan,focused,changed} from '../scripts/check-changes.mjs';

test('documentation can skip code checks only with a known good parent',()=>{
  assert.equal(plan(['README.md','docs/guide.md','AGENTS.md']).scope,'docs');
  assert.equal(plan(['README.md'],false).scope,'full');
  assert.equal(plan(['docs/architecture/JINAM_ARCHITECTURE.md']).scope,'full');
  assert.equal(plan(['docs/backup-site/backup-info.html']).scope,'full');
  assert.equal(plan([]).scope,'full');
  assert.throws(()=>changed('missing'));
});

test('Back changes include keyboard, navigation and mobile checks without unrelated billing suites',()=>{
  const p=plan(['app/scroll-back-controls.tsx','README.md']);
  assert.equal(p.scope,'navigation');
  assert.ok(p.browser.includes('back-navigation'));
  assert.ok(p.browser.includes('responsive-audit --mobile-device'));
  assert.ok(p.tests.includes('navigation-contract'));
  assert.ok(!p.tests.includes('order-commerce'));
  assert.deepEqual(focused(p.scope),p);
});

test('combine related screens, run all tests for wider changes or business logic',()=>{
  const files=['app/order-setup-dialogs.css','app/order-overview.css'];
  const result=plan(files);
  assert.equal(result.scope,'entries,setup');
  assert.equal(result.browser.filter(b=>b==='order-page-audit').length,1);
  assert.ok(result.browser.includes('variable-rates'));
  for(const path of ['app/global-navigation.css','app/lib/order-commerce.ts','app/api/erp/orders/route.ts','app/orders.tsx','app/unknown.css','package-lock.json','.github/workflows/ci.yml','migrations/new.sql','tests/order-commerce.test.mjs']){
    assert.equal(plan([...files,path]).scope,'full',path);
  }
  assert.throws(()=>focused('unknown'));
  assert.throws(()=>focused('entries,setup,production'));
});

test('every selected test and browser mode exists',()=>{
  const source=readFileSync('tests/stabilization-smoke.cjs','utf8');
  for(const name of ['navigation','entries','setup','production','catalog']){
    const selected=focused(name);
    for(const suite of selected.tests)assert.ok(existsSync('tests/'+suite+'.test.mjs'),suite);
    for(const suite of selected.browser){
      if(suite==='catalog')assert.ok(existsSync('tests/catalog-browser.cjs'));
      else assert.ok(source.includes("'--"+suite.split(' ')[0]+"'"),suite);
    }
  }
});
