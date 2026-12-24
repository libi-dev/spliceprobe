const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { analyze, info } = require('./core.cjs');
const checks = {
  main: [4, 'width', 'height', 'sample_rate', 'time_base'],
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
test('second example', () => verify(analyze(...checks.second), checks.expected));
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
