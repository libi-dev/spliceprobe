'use strict';
const video = {codec_type:'video', codec_name:'h264', width:1920, height:1080,
  pix_fmt:'yuv420p', time_base:'1/90000', avg_frame_rate:'30/1'};
const audio = {codec_type:'audio', codec_name:'aac', sample_rate:'48000', channels:2,
  channel_layout:'stereo', time_base:'1/48000'};
const sample = [
  JSON.stringify({streams:[video,audio]}),
  JSON.stringify({streams:[{...video,width:1280,height:720,time_base:'1/60000'},
    {...audio,sample_rate:'44100',time_base:'1/44100'}]}),
];
const info = {
  name:'SpliceProbe', labels:['First clip JSON','Second clip JSON'], sample,
  description:'Compare two ffprobe JSON reports before joining clips.',
  usage:'ffprobe -v error -show_streams -show_data_hash sha256 -of json clip.mp4',
  limit:'Matching metadata cannot guarantee a clean join or continuous timestamps.',
};
const limit = 2 * 1024 * 1024;
const common = ['codec_name','profile','level','time_base','extradata_hash'];
const picture = ['width','height','pix_fmt','sample_aspect_ratio','field_order','color_range',
  'color_space','color_transfer','color_primaries','avg_frame_rate'];
const sound = ['sample_rate','channels','channel_layout','sample_fmt'];
const attributes = new Set([...common,...picture,...sound]);
const missing = v => v == null || String(v).trim() === '' || v === 'N/A' || v === 'unknown';
function parse(text, label) {
  if (typeof text !== 'string' || !text.trim() || new TextEncoder().encode(text).length > limit)
    throw Error(label + ' needs a UTF-8 JSON report up to 2 MiB.');
  let report;
  try { report=JSON.parse(text.replace(/^\uFEFF/,'')); }
  catch { throw Error(label + ' contains invalid JSON. Use ffprobe with -of json.'); }
  const streams = report?.streams;
  if (!Array.isArray(streams) || !streams.length)
    throw Error(label + ' needs a nonempty streams array. Include -show_streams.');
  for (const [i,stream] of streams.entries()) {
    for (const key of ['codec_type','codec_name']) {
      if (typeof stream?.[key] !== 'string' || missing(stream[key]))
        throw Error(label + ' stream ' + i + ' needs ' + key + '.');
    }
    for (const k of Object.keys(stream)) {
      const v=stream[k];
      if (attributes.has(k) && v!=null && typeof v!=='string' && !Number.isFinite(v))
        throw Error(label + ' stream ' + i + ' has invalid ' + k + '.');
    }
  }
  return streams;
}
function comparable(value, key) {
  if (missing(value)) return null;
  const s=String(value);
  const m=/^(\d{1,12})[/:](\d{1,12})$/.exec(s);
  if (['time_base','avg_frame_rate','sample_aspect_ratio'].includes(key) && m) {
    let a=Number(m[1]), b=Number(m[2]);
    if (!a || !b) return null;
    while (b) [a,b]=[b,a%b];
    return Number(m[1])/a + '/' + Number(m[2])/a;
  }
  return s;
}
function analyze(first, second) {
  const clips=[parse(first,'Clip A'),parse(second,'Clip B')];
  const rows=[], gaps=[];
  for (let i=0; i<Math.max(clips[0].length,clips[1].length); i++) {
    const [a,b]=clips.map(c=>c[i]);
    if (!a || !b || a.codec_type!==b.codec_type) {
      rows.push([i,'Stream',a?.codec_type ?? 'Absent',b?.codec_type ?? 'Absent','Layout']);
      continue;
    }
    const type=a.codec_type;
    const keys=common.concat(type==='video'?picture:type==='audio'?sound:[]);
    const required=['time_base',...(type==='video'?['width','height','pix_fmt']:
      type==='audio'?['sample_rate','channels']:[])];
    for (const key of keys) {
      const left=comparable(a[key],key), right=comparable(b[key],key);
      if (left===null && right===null && required.includes(key)) gaps.push({stream:i,field:key});
      if (left===right) continue;
      rows.push([i,key,left===null?'—':a[key],right===null?'—':b[key],
        left===null || right===null?'Missing':key==='avg_frame_rate'?'Timing':'Mismatch']);
    }
  }
  const counts=clips.map(c=>c.length);
  const summary=rows.length+' difference'+(rows.length===1?'':'s')+' · '+counts.join(' vs ')+' streams';
  return {columns:['Stream','Attribute','Clip A','Clip B','Review'], rows, summary, counts, gaps};
}
if (typeof module !== 'undefined') module.exports = { analyze, info, limit };
