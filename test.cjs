const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { analyze, info } = require('./core.cjs');
const checks = {
  main: [5, 'width', 'height', 'sample_rate', 'time_base'],
  second: [
    '{"streams":[{"codec_type":"audio","codec_name":"aac"}]}',
    '{"streams":[{"codec_type":"audio","codec_name":"aac"},{"codec_type":"audio","codec_name":"aac"}]}',
  ],
  expected: [1, 'Absent'],
  bad: ['{}', '{}'],
};
function verify(result, expected) {
  assert.equal(result.rows.length, expected[0], 'row count');
  for (const row of result.rows) assert.equal(row.length, result.columns.length);
  for (const needle of expected.slice(1))
    assert.ok(
      JSON.stringify(result.rows).includes(needle),
      needle + ' missing in ' + JSON.stringify(result.rows).slice(0, 300),
    );
  assert.deepEqual(
    result,
    JSON.parse(JSON.stringify(result)),
    'all values round trip through JSON',
  );
}
test('demo exercises the primary use case', () => verify(analyze(...info.sample), checks.main));
test('missing stream is reported at its position', () => verify(analyze(...checks.second), checks.expected));
test('rejects malformed input', () => assert.throws(() => analyze(...checks.bad)));
test('handles byte order marks', () =>
  assert.deepEqual(
    analyze(...info.sample.map((text) => '\ufeff' + text)),
    analyze(...info.sample),
  ));
test('CLI output matches the library', () => {
  const result = spawnSync(process.execPath, ['cli.cjs', '--demo'], {
    cwd: __dirname,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), analyze(...info.sample));
});
test('Equivalent input yields no differences', () => {
  assert.equal(analyze(info.sample[0], info.sample[0]).rows.length, 0);
});

const wrap = (...streams) => JSON.stringify({streams});
const a = JSON.parse(info.sample[0]).streams;
function cli(args, input) {
  return spawnSync(process.execPath,['cli.cjs',...args],{cwd:__dirname,encoding:'utf8',input});
}
test('reordered video and audio give two layout rows without irrelevant field changes',()=>{
  assert.deepEqual(analyze(wrap(...a),wrap(...a.slice().reverse())).rows,[
    [0,'Stream','video','audio','Layout'],[1,'Stream','audio','video','Layout']
  ]);
});
test('rational fields and numeric strings compare by value',()=>{
  const b = {...a[0],width:'1920',avg_frame_rate:'60000/2000',time_base:'2/180000'};
  assert.deepEqual(analyze(wrap(a[0]),wrap(b)).rows,[]);
});
test('average frame rate is advisory and one-sided fields are missing',()=>{
  const b = {...a[0],avg_frame_rate:'25/1',profile:'Main'};
  assert.deepEqual(analyze(wrap(a[0]),wrap(b)).rows.map(r=>r[4]),['Missing','Timing']);
});
test('unknown timing and absent core fields are reported separately',()=>{
  const short=wrap({codec_type:'audio',codec_name:'aac',time_base:'0/0'});
  const result=analyze(short,short);
  assert.deepEqual(result.gaps.map(g=>g.field),['time_base','sample_rate','channels']);
  assert.equal(result.rows.length,0);
});
test('compares codec configuration hashes, ignores tags and filenames',()=>{
  const first={...a[0],extradata_hash:'SHA256:aaa',tags:{comment:'private'}};
  const second={...a[0],extradata_hash:'SHA256:bbb'};
  const r=analyze(wrap(first),wrap(second));
  assert.equal(r.rows[0][1],'extradata_hash');
  assert.doesNotMatch(JSON.stringify(r),/private/);
});
test('rejects excessive bytes, objects and missing codec data even in extra streams',()=>{
  for (const text of ['π'.repeat(1048577),wrap(),wrap(null),wrap(a[0],{...a[1],channels:{}}),
    wrap({...a[0],codec_name:[]}),wrap({...a[0],codec_type:''})])
    assert.throws(()=>analyze(info.sample[0],text));
});
test('CLI supports stdin and check mode for jobs',()=>{
  assert.equal(cli(['--check','--demo']).status,1);
  assert.equal(cli(['--check','-','examples/input-1.txt'],info.sample[0]).status,0);
  assert.equal(cli(['-','-']).status,2);
  assert.equal(cli(['-','examples/input-2.txt'],Buffer.from([255])).status,2);
  assert.equal(cli(['--check','-','examples/input-1.txt'],'{}').status,2);
});
test('published fixture files match the browser example',()=>{
  const read=name=>JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname,'examples',name),'utf8'));
  assert.deepEqual(read('result.json'),analyze(...info.sample));
  assert.deepEqual(read('input-2.txt'),JSON.parse(info.sample[1]));
});
