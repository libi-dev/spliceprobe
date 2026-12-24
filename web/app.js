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
$('title').textContent = info.description;
$('how').textContent = info.usage;
$('limits').textContent = info.limit + ' · 2 MiB per input. Downloads include all results.';
function invalidate(message) {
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
    label = el('label', name),
    open = el('button', 'Open file ↑'),
    file = el('input'),
    field = el('textarea');
  let token = 0;
  field.id = 'input' + i;
  field.setAttribute('aria-label', name);
  field.placeholder = name;
  field.spellcheck = false;
  field.oninput = () => {
    token++;
    invalidate('Inputs changed · Run to refresh');
  };
  file.hidden = true;
  file.type = 'file';
  open.onclick = (e) => {
    e.preventDefault();
    file.click();
  };
  async function read(f) {
    const id = ++token;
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
    for (const cell of row) tr.append(el('td', cell ?? '—'));
    body.append(tr);
  }
  $('range').textContent = view.length
    ? start + 1 + '–' + Math.min(start + size, view.length) + ' of ' + view.length + ' rows'
    : data.rows.length
      ? 'No matching rows'
      : 'No rows to display';
  $('prev').disabled = !start;
  $('next').disabled = start + size >= view.length;
  $('grid').scrollTop = 0;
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
function calculate() {
  try {
    data = analyze(...fields.map((f) => f.value));
    $('alert').hidden = true;
    $('result').hidden = false;
    $('summary').textContent = data.summary;
    $('state').textContent = 'Complete · ' + data.rows.length + ' rows';
    const tr = el('tr');
    for (const h of data.columns) tr.append(el('th', h));
    $('head').replaceChildren(tr);
    $('search').value = '';
    $('native').hidden = !data.file;
    if (data.file) $('native').textContent = data.file.name + ' ↓';
    filter();
  } catch (e) {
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
$('native').onclick = () => download(data.file.name, data.file.content);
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
$('demo').onclick = () => {
  fields.forEach((f, i) => {
    f.value = info.sample[i];
    f.oninput();
  });
  calculate();
  $('state').textContent = 'Sample data · Replace it to try your own';
};
$('clear').onclick = () => {
  for (const f of fields) {
    f.value = '';
    f.oninput();
  }
  invalidate('Ready for input');
  fields[0].focus();
};
$('demo').click();
