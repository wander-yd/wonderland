// node tools/buds.cjs <pwsh> [picture] : the earbuds test from start to end, with a stand-in for the earbuds.
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path'), assert = require('assert'), root = path.join(__dirname, '..');
(async () => {
  let heard = '', said = ''; const buds = spawn('python3', [path.join(root, 'tests/buds.py'), '8130']); buds.stdout.on('data', d => heard += d); buds.stderr.on('data', d => console.error('' + d)); while (!heard.includes('ready')) await new Promise(r => setTimeout(r, 50));
  const ps = spawn(process.argv[2], ['-NoProfile', '-File', path.join(root, 'tools/buds-test/buds.ps1'), '-Fake', '8130', '-NoBrowser', '-Port', '8131']); ps.stdout.on('data', d => said += d); ps.stderr.on('data', d => console.error('' + d)); const ended = new Promise(r => ps.on('exit', r));
  while (!said.includes('8131')) { assert(ps.exitCode === null, said); await new Promise(r => setTimeout(r, 50)); }
  assert.equal((await fetch('http://localhost:8131/now')).status, 403, 'only the page itself may read');
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 860, height: 960 } }), bad = []; p.on('pageerror', e => bad.push(e.message)); const says = t => p.waitForFunction(t => document.getElementById('say').textContent.includes(t), t, { timeout: 20000 });
  await p.goto('http://127.0.0.1:8131/?hold=6'); await says('連上了。坐直'); await p.click('#next'); await says('低頭'); await says('成功了'); let left = 0; for (let i = 0; i < 40; i++) { const t = await p.textContent('#turn'); if (/左/.test(t)) left = Math.max(left, parseInt(t.slice(2))); await p.waitForTimeout(60); } assert(left > 18 && left < 32, `turned ${left}`);
  await says('最後'); if (process.argv[3]) await p.screenshot({ path: process.argv[3] }); await p.click('#next'); await says('完成'); const text = await p.inputValue('#text'); console.log(text); assert(/偏差：[0-4]\.\d°/.test(text)); assert(/每秒讀到：[3-5]\d/.test(text));
  await p.click('#stop'); await says('已經結束'); await ended; await new Promise(r => setTimeout(r, 200)); for (const m of ['got 124 1', 'got 195 0', 'got 195 4', 'got 195 1', 'got 124 0']) assert(heard.includes(m), `${m} is missing`); assert.deepEqual(bad, []); console.log('the earbuds test works, and lets go at the end'); await b.close(); buds.kill();
})().catch(e => { console.error(e); process.exit(1); });
