const $ = (id) => document.getElementById(id);
const el = (tag, t) => {
  const n = document.createElement(tag);
  if (t !== undefined) n.textContent = t;
  return n;
};
let data,
  view = [],
  start = 0;
const size = 40;
let example = null;
let saved = ['',''];
const choices = ['Resolution & audio', 'Missing audio', 'Reordered tracks', 'Matching clips'];
function setSample(index) {
  example = index;
  [...$('samples').children].slice(1).forEach((button,i) =>
    button.setAttribute('aria-pressed',String(index===i)));
}
function invalidate(message) {
  setSample(null);
  data = null;
  view = [];
  $('result').hidden = true;
  $('alert').hidden = true;
  $('state').textContent = message;
}
function warn(e) {
  invalidate('Check your input');
  $('alert').textContent = e.message;
  $('alert').hidden = false;
}
const fields = info.labels.map((name, i) => {
  const box = el('div'),
    label = el('div'),
    open = el('button', 'Open JSON ↑'),
    file = el('input'),
    field = el('textarea');
  let token = 0;
  field.id = 'input' + i;
  field.setAttribute('aria-label', name);
  field.placeholder = 'Paste or drop a report';
  label.className = 'bar';
  const textLabel = el('label',name);
  textLabel.htmlFor = field.id;
  label.append(textLabel);
  open.setAttribute('aria-label','Open JSON for clip '+(i?'B':'A'));
  field.spellcheck = false;
  field.oninput = () => {
    token++;
    invalidate('Inputs changed · Compare to refresh');
  };
  file.hidden = true;
  file.type = 'file';
  open.onclick = (e) => {
    e.preventDefault();
    file.click();
  };
  async function read(f) {
    const id = ++token;
    field.value = '';
    invalidate('Reading input…');
    try {
      if (!f || f.size > 2097152) throw Error('Choose a UTF-8 file up to 2 MiB.');
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer());
      if (id === token) {
        field.value = text;
        field.oninput();
      }
    } catch (e) {
      if (id === token) {
        field.value = '';
        warn(e);
      }
    }
  }
  file.onchange = () => {
    if (file.files.length) read(file.files[0]);
    file.value = '';
  };
  field.ondragover = (e) => e.preventDefault();
  field.ondrop = (e) => {
    e.preventDefault();
    read(e.dataTransfer.files[0]);
  };
  label.append(open);
  box.append(label, field, file);
  $('inputs').append(box);
  return field;
});
function draw() {
  const body = $('rows');
  body.replaceChildren();
  for (const row of view.slice(start, start + size)) {
    const tr = el('tr');
    row.forEach((cell, i) => {
      const td = el('td');
      if (i===4) td.append(el('span',cell));
      else td.textContent=cell;
      if (i===4) td.firstChild.className='badge '+cell;
      tr.append(td);
    });
    body.append(tr);
  }
  $('range').textContent = view.length
    ? start + 1 + '–' + Math.min(start + size, view.length) + ' of ' + view.length + ' rows'
    : data.rows.length
      ? 'No matching rows'
      : 'No differences in compared fields';
  $('grid').hidden=!view.length;
  $('pager').hidden=view.length<=size;
  $('prev').disabled = !start;
  $('next').disabled = start + size >= view.length;
  $('grid').scrollTop = 0;
  $('grid').scrollLeft = 0;
}
function filter() {
  if (!data) return;
  const q = $('search').value.toLowerCase();
  view = q
    ? data.rows.filter((r) => r.some((c) => String(c).toLowerCase().includes(q)))
    : data.rows;
  start = 0;
  draw();
}
function drawCards() {
  $('cards').replaceChildren();
  for (const [index,field] of fields.entries()) {
    const streams = JSON.parse(field.value.replace(/^\uFEFF/,'')).streams;
    const card = el('div');
    card.className = 'clip';
    const heading = el('div');
    heading.className='bar';
    const tag=el('span',index?'CLIP B':'CLIP A');
    tag.className='tag';
    heading.append(tag,el('small',streams.length+' stream'+(streams.length===1?'':'s')));
    card.append(heading);
    for (const [i,s] of streams.slice(0,4).entries()) {
      const track=el('div');
      track.className='track';
      const text = s.codec_type==='video' ? (s.width??'?')+' × '+(s.height??'?') :
        s.codec_type==='audio' ? (s.sample_rate??'?')+' Hz' : s.codec_type;
      track.append(el('span','#'+i+'  '+s.codec_name.slice(0,18).toUpperCase()),
        el('b',text),el('span',s.codec_type==='video'?s.pix_fmt:s.channel_layout));
      card.append(track);
    }
    if (streams.length>4) card.append(el('small','Plus '+(streams.length-4)+' more streams in the comparison.'));
    $('cards').append(card);
  }
}
function advice() {
  const keys = new Set(data.rows.map(r=>r[1]));
  const hint=$('hint');
  hint.className='';
  let message;
  if (keys.has('Stream')) message='Check stream order and missing tracks first. A video stream and an audio stream at the same position are reported as one layout change.';
  else if (keys.has('codec_name')) message='The codecs differ. Review how you will map and encode each stream before joining.';
  else if (keys.has('width') || keys.has('height')) message='Frame sizes differ. Choose a common output size before encoding. Stream copy will not resize frames.';
  else if (keys.has('time_base')) message='Check the time bases before joining. They define the units used for timestamps.';
  else if (keys.has('sample_rate')) message='Review audio sample rates. Stream copy will not resample the audio.';
  else if (data.rows.length) message='Review the changed fields in the source reports. Average frame rate differences are advisory.';
  else if (!data.gaps.length) {
    message='Compared fields match. Inspect timestamps and play across the edit point to confirm the result.';
    hint.className='equal';
  }
  if (data.gaps.length) {
    const first=data.gaps.slice(0,4).map(g=>'#'+g.stream+' '+g.field).join(', ');
    message=(message?message+' ':'')+'Incomplete reports. Both omit usable values for '+first+
      (data.gaps.length>4?' and '+(data.gaps.length-4)+' more.':'.');
    hint.className='warn';
  }
  hint.textContent=message;
}
function calculate() {
  try {
    data = analyze(...fields.map((f) => f.value));
    $('alert').hidden = true;
    $('result').hidden = false;
    $('editor').open=false;
    $('summary').textContent = data.summary;
    $('state').textContent = 'Complete · ' + data.rows.length + ' rows';
    const tr = el('tr');
    for (const h of data.columns) tr.append(el('th', h));
    $('head').replaceChildren(tr);
    $('search').value = '';
    drawCards();
    advice();
    filter();
  } catch (e) {
    $('editor').open=true;
    warn(e);
  }
}
function download(name, content) {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$('save').onclick = () => download(info.name + '-report.json', JSON.stringify(data, null, 2));
$('run').onclick = calculate;
$('search').oninput = filter;
$('prev').onclick = () => {
  start -= size;
  draw();
};
$('next').onclick = () => {
  start += size;
  draw();
};
function choose(i) {
  if (example===null) saved=fields.map(f=>f.value);
  const a=JSON.parse(info.sample[0]).streams;
  const right=[JSON.parse(info.sample[1]).streams, [a[0]], [a[1],a[0]], a][i];
  fields.forEach((f,index)=>{
    f.value=JSON.stringify({streams:index?right:a},null,2);
    f.oninput();
  });
  setSample(i);
  calculate();
  $('state').textContent='Example reports · Replace both to try your own';
}
choices.forEach((name,i)=>{
  const button=el('button',name);
  button.onclick=()=>choose(i);
  $('samples').append(button);
});
$('editor').addEventListener('toggle',()=>{
  if ($('editor').open && example!==null) {
    fields.forEach((f,i)=>{ f.value=saved[i]; f.oninput(); });
    $('state').textContent='Ready for your reports';
  }
});
$('clear').onclick = () => {
  for (const f of fields) {
    f.value = '';
    f.oninput();
  }
  invalidate('Ready for input');
  fields[0].focus();
};
choose(0);
