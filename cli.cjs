#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { analyze, info } = require('./core.cjs');
function read(path) {
  if (path !== '-' && fs.statSync(path).size > 2097152) throw Error('Limit each input to 2 MiB.');
  const buf = fs.readFileSync(path === '-' ? 0 : path);
  if (buf.length > 2097152) throw Error('Limit each input to 2 MiB.');
  return new TextDecoder('utf-8', { fatal: true }).decode(buf);
}
function main(args) {
  const demo = args.includes('--demo'),
    exportFile = args.includes('--export');
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      info.name +
        ' · ' +
        info.description +
        '\n\nnode cli.cjs [--export] (--demo | ' +
        info.labels.map((_, i) => 'input' + (i + 1)).join(' ') +
        ')\nInputs in order: ' +
        info.labels.join(' / ') +
        '\nUse - once for stdin. Default output is JSON.\n' +
        info.usage +
        '\n' +
        info.limit,
    );
    return;
  }
  const paths = args.filter((x) => x !== '--demo' && x !== '--export');
  if (
    paths.length !== (demo ? 0 : info.labels.length) ||
    paths.filter((x) => x === '-').length > 1
  )
    throw Error('Incorrect inputs. Run node cli.cjs --help for usage.');
  const result = analyze(...(demo ? info.sample : paths.map(read)));
  if (exportFile && !result.file)
    throw Error('This report has no additional file. Omit --export for JSON.');
  process.stdout.write(exportFile ? result.file.content : JSON.stringify(result, null, 2) + '\n');
}
try {
  main(process.argv.slice(2));
} catch (e) {
  console.error(info.name + ': ' + String(e.message).replace(/[\0-\x1f\x7f-\x9f]/g, ' '));
  process.exitCode = 2;
}
