// Run every root-level regression and retain diagnostics separately from assertions.
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {artifact} = require('../browser-support.cjs');
const root = path.resolve(__dirname, '..');
const reports = new Set(['qa-edge-gallery.cjs', 'qa-manual-angles.cjs',
  'qa-gesture-matrix.cjs', 'qa-gesture-pointer.cjs']);
const tests = fs.readdirSync(root).sort().filter(name =>
  /^(?:test|qa)(?:-.+)?\.cjs$/.test(name) ||
  ['backup.test.cjs', 'backup-browser.cjs'].includes(name)
).map(name => ({
  name, kind: reports.has(name) ? 'diagnostic' :
    name.startsWith('qa') || name === 'backup-browser.cjs' ? 'browser' : 'logic'
}));
const args = process.argv.slice(2);
const parallel = Number(args.find(arg => arg.startsWith('--jobs='))?.slice(7) ?? 1);
if (![1, 2].includes(parallel)) throw Error('Use --jobs=1 or --jobs=2');
if (args.includes('--list')) {
  for (const test of tests) console.log(test.kind, test.name);
} else {
  const results = [];
  const output = artifact('results.json');
  async function run() {
    while (tests.length) {
      const test = tests.shift();
      const fd = fs.openSync(artifact(test.name + '.log'), 'wx');
      const start = Date.now();
      try {
        const child = spawn(process.execPath, [test.name], {
          cwd:root, timeout:900000, stdio:['ignore',fd,fd], windowsHide:true,
          env:{...process.env, CUBE_QA_DIR:path.dirname(output)}
        });
        await new Promise(resolve => {
          child.on('error', error => { test.error = error.message; });
          child.once('close', (code, signal) => {
            Object.assign(test, {code,signal,ms:Date.now()-start});
            resolve();
          });
        });
      } finally { fs.closeSync(fd); }
      const failed = test.code !== 0 || !!test.error;
      if (failed) process.exitCode = 1;
      results.push(test);
      fs.writeFileSync(output, JSON.stringify(results, null, 2));
      console.log(results.length, failed ? 'FAIL' : test.kind === 'diagnostic' ? 'REVIEW' : 'PASS', test.name);
    }
  }
  Promise.all(Array.from({length:parallel},run)).then(() => {
    for (const kind of ['logic','browser','diagnostic']) {
      const group = results.filter(test => test.kind === kind);
      console.log(kind, group.length, 'entries,', group.filter(t => t.code !== 0 || t.error).length, 'failed');
    }
    console.log('Review diagnostic measurements and screenshots in', path.dirname(output));
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
