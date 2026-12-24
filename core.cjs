'use strict';
const info = {
  name: 'SpliceProbe',
  category: 'Media',
  description:
    'Compare two ffprobe reports before joining videos. Spot mismatched streams, dimensions, audio layouts and time bases.',
  usage:
    'Run ffprobe -v error -show_streams -show_data_hash sha256 -of json clip.mp4 for each clip. Load the reports in playback order. The comparison pairs streams by position.',
  limit:
    'Checks stream metadata and available extradata hashes. Frame rate differences are advisory. Matching metadata cannot guarantee a clean edit or timestamp continuity.',
  labels: ['First clip JSON', 'Second clip JSON'],
  sample: [
    '{"streams":[{"codec_type":"video","codec_name":"h264","width":1920,"height":1080,"time_base":"1/90000"},{"codec_type":"audio","codec_name":"aac","sample_rate":"48000"}]}',
    '{"streams":[{"codec_type":"video","codec_name":"h264","width":1280,"height":720,"time_base":"1/60000"},{"codec_type":"audio","codec_name":"aac","sample_rate":"44100"}]}',
  ],
};
function object(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
function report(headers, rows, summary, file = null) {
  summary = summary
    .replace(
      /(^| · )1 ((?:[a-z]+ )*?)([a-z]+)s\b/g,
      (phrase, sep, prefix, stem) =>
        sep + '1 ' + prefix + (stem === 'stretche' ? 'stretch' : stem),
    )
    .replace(/(^| · )1 need review$/, (_, sep) => sep + '1 needs review');
  return { columns: headers.split('|'), rows, summary, file };
}
function required(obj, keys) {
  for (const key of keys)
    ensure(
      object(obj) && Object.hasOwn(obj, key) && obj[key] != null && String(obj[key]).trim(),
      'Missing ' + key,
    );
}
function json(t) {
  try {
    return JSON.parse(t);
  } catch {
    throw Error('Invalid JSON. Check quotes, brackets and commas.');
  }
}
function ensure(condition, message = 'Check the input format.') {
  if (!condition) throw new Error(message);
}
function run(a, b) {
  const clips = [a, b].map((s) => {
    const streams = json(s)?.streams;
    ensure(Array.isArray(streams) && streams.length, 'Expected a nonempty streams array.');
    streams.forEach((x) => required(x, ['codec_type', 'codec_name']));
    return streams;
  });
  const rows = [];
  for (let i = 0; i < Math.max(...clips.map((c) => c.length)); i++) {
    const [x, y] = clips.map((s) => s[i]);
    if (!x || !y) {
      rows.push([i, 'Stream', x?.codec_type ?? 'Absent', y?.codec_type ?? 'Absent', 'Layout']);
      continue;
    }
    for (const k of [
      'codec_type',
      'codec_name',
      'profile',
      'extradata_hash',
      'time_base',
      'width',
      'height',
      'pix_fmt',
      'sample_aspect_ratio',
      'color_space',
      'field_order',
      'sample_rate',
      'channels',
      'channel_layout',
      'sample_fmt',
      'avg_frame_rate',
    ]) {
      const left = x[k] ?? '—',
        right = y[k] ?? '—';
      ensure(
        ['number', 'string'].includes(typeof left) && ['number', 'string'].includes(typeof right),
        'Invalid stream attribute.',
      );
      if (String(left) !== String(right))
        rows.push([
          i,
          k,
          left,
          right,
          k === 'avg_frame_rate'
            ? 'Timing'
            : left === '—' || right === '—'
              ? 'Missing'
              : 'Mismatch',
        ]);
    }
  }
  return report(
    'Stream|Attribute|First|Second|Review',
    rows,
    rows.length + ' differences · ' + clips[0].length + ' vs ' + clips[1].length + ' streams',
  );
}
function analyze(...inputs) {
  ensureCount(inputs);
  return run(...inputs.map((t) => t.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n')));
}
function ensureCount(inputs) {
  if (
    inputs.length !== info.labels.length ||
    inputs.some(
      (t) => typeof t !== 'string' || !t.trim() || new TextEncoder().encode(t).length > 2097152,
    )
  )
    throw new Error('Supply each input as nonempty UTF-8 text up to 2 MiB.');
}
if (typeof module !== 'undefined') module.exports = { analyze, info };
