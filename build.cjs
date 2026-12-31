const fs = require('node:fs'),
  path = require('node:path');
const load = (f) => fs.readFileSync(path.resolve(__dirname, f), 'utf8').replaceAll('\r\n', '\n');
const script = ['core.cjs', 'web/app.js']
  .map((f) => load(f).replace(/<\/script/gi, '<\\/script'))
  .join('\n');
const page =
  load('web/template.html').replace('<!-- APP -->', () => '<script>\n' + script + '\n</script>') +
  '\n<!--\n' +
  load('LICENSE') +
  '-->\n';
fs.writeFileSync(path.resolve(__dirname, 'index.html'), page);
fs.writeFileSync(path.resolve(__dirname,'docs/index.html'),page);
const {info,analyze}=require('./core.cjs');
const writeJSON=(file,data)=>fs.writeFileSync(path.resolve(__dirname,'examples',file),JSON.stringify(data,null,2)+'\n');
info.sample.forEach((s,i)=>writeJSON('input-'+(i+1)+'.txt',JSON.parse(s)));
writeJSON('result.json',analyze(...info.sample));
