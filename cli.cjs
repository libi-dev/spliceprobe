#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { analyze, info, limit } = require('./core.cjs');

function read(file) {
  const buf = Buffer.alloc(limit + 1);
  const fd = file==='-' ? 0 : fs.openSync(file, 'r');
  let used = 0;
  try {
    while (used < buf.length) {
      const n=fs.readSync(fd, buf, used, buf.length - used, null);
      if (!n) break;
      used += n;
    }
  } finally { if (file!=='-') fs.closeSync(fd); }
  if (used > limit) throw Error('Limit each report to 2 MiB.');
  return new TextDecoder('utf-8', {fatal:true}).decode(buf.subarray(0,used));
}
function main(args) {
  const usage='node cli.cjs [--check] (--demo | first.json second.json)';
  if (args.includes('--help') || args.includes('-h')) {
    console.log([info.description,usage,'Use - for one report on stdin. Output is JSON.',
      '--check exits 1 for differences or incomplete core fields. Bad input exits 2.',
      info.usage,info.limit].join('\n'));
    return;
  }
  const paths=args.filter(x=>x!=='--check');
  const demo=paths.length===1 && paths[0]==='--demo';
  if (!demo && (paths.length!==2 || paths.some(p=>p.startsWith('--')) || paths.every(p=>p==='-')))
    throw Error(usage);
  const report=analyze(...(demo ? info.sample : paths.map(read)));
  process.stdout.write(JSON.stringify(report,null,2)+'\n');
  if (args.includes('--check') && (report.rows.length || report.gaps.length)) process.exitCode=1;
}
try { main(process.argv.slice(2)); }
catch (err) {
  console.error(info.name+': '+err.message.replace(/[\0-\x1f\x7f-\x9f]/g,' '));
  process.exitCode=2;
}
