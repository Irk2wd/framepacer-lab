import { compare, MAX_BYTES } from './src/metrics.js';
import { readFrames } from './src/csv.js';
import { samples } from './src/samples.js';
import { drawGraph } from './chart.js';

const get = id => document.getElementById(id);
const data = samples();
const scenarios = {spikes:'局部卡顿', tuned:'平滑优化'};
let inputs;
let report;
let selected;
let zoom = false;

function label(tag, value, className = '') {
  const el = document.createElement(tag);
  el.textContent = value;
  el.className = className;
  return el;
}

function useDemo(mode) {
  inputs = {
    a:{name:'基准', frames:data.baseline},
    b:{name:scenarios[mode], frames:data[mode]},
  };
  refresh(mode);
}

function metric(name, key, unit, lowerIsBetter) {
  const a = report.baseline[key];
  const b = report.candidate[key];
  const diff = key === 'overPercent' ? b - a : 100 * (b / a - 1);
  const delta = (diff > 0 ? '+' : '') + diff.toFixed(1) + (key === 'overPercent' ? ' pp' : '%');
  const style = Math.abs(diff) < 0.05 ? '' : (diff < 0) === lowerIsBetter ? 'better' : 'worse';
  const card = label('article', '', 'metric');
  const pair = label('div', 'A  ' + a.toFixed(2) + (key === 'overPercent' ? '%' : ''));
  pair.append(label('em', delta, style));
  card.append(label('h2', 'B · ' + name), label('strong', b.toFixed(2)), label('small', unit), pair);
  return card;
}

function renderGraph() {
  if (!report) return;
  const span = report.candidate.spans[selected];
  get('zoom').disabled = !span;
  get('zoom').textContent = zoom ? '查看全程' : '放大选区';
  drawGraph({
    svg:get('chart'), readout:get('readout'),
    a:inputs.a.frames, b:inputs.b.frames,
    budget:report.budgetMs, span, zoom, frame:span?.peakFrame ?? 1,
  });
}

function renderRanking(spans) {
  const host = get('spans');
  get('count').textContent = '共 ' + spans.length + ' 段';
  if (!spans.length) {
    host.replaceChildren(label('p','本次对照的所有帧都在预算内。可以提高目标帧率，再观察耗时。','empty'));
    return;
  }
  const buttons = spans.slice(0, 20).map((span, i) => {
    const button = document.createElement('button');
    const range = span.first === span.last ? span.first : `${span.first}–${span.last}`;
    button.append('第 ' + range + ' 帧', label('strong', '+' + span.excessMs.toFixed(2) + ' ms'),
      label('span', `峰值 ${span.peakMs.toFixed(2)} ms · 共 ${span.last - span.first + 1} 帧`));
    button.setAttribute('aria-pressed', String(i === selected));
    button.onclick = () => {
      buttons[selected].setAttribute('aria-pressed','false');
      selected = i;
      button.setAttribute('aria-pressed','true');
      renderGraph();
    };
    return button;
  });
  host.replaceChildren(...buttons);
  host.scrollTop = 0;
  if (spans.length > 20) host.append(label('p','只显示前 20 段，完整列表见导出报告。'));
}

function refresh(mode) {
  report = compare(inputs.a.frames, inputs.b.frames, Number(get('target').value));
  selected = 0;
  zoom = false;
  for (const key of Object.keys(scenarios)) get(key).setAttribute('aria-pressed', String(mode === key));
  const {candidate:b, baseline:a, failures, budgetMs} = report;
  get('subtitle').textContent = `${mode ? '模拟数据' : '自定义对比'} · A ${a.frames} 帧 / B ${b.frames} 帧 · 仅在本机计算`;
  get('nameA').textContent = 'A  ' + inputs.a.name;
  get('nameB').textContent = 'B  ' + inputs.b.name;
  get('budget').textContent = '预算 ' + budgetMs.toFixed(2) + ' ms';
  get('metrics').replaceChildren(
    metric('平均帧率', 'fps', 'FPS', false), metric('1% Low', 'lowFps', 'FPS', false),
    metric('P99 帧时间', 'p99Ms', 'ms', true), metric('超时帧占比', 'overPercent', '%', true),
  );
  get('verdict').dataset.ok = String(!failures.length);
  get('status').textContent = failures.length ? '检测到回退' : '通过回退检查';
  get('detail').textContent = failures.length ? failures.join('，') + '。' : '平均帧率与 P99 均在允许的变化范围内。';
  renderRanking(b.spans);
  renderGraph();
}

async function loadSide(id, previous) {
  const file = get(id).files[0];
  if (!file) return previous;
  if (file.size > MAX_BYTES) throw new Error('文件不能超过 8 MiB');
  return {name:file.name, frames:readFrames(await file.text())};
}

get('upload-form').onsubmit = async event => {
  event.preventDefault();
  get('apply').disabled = true;
  try {
    if (!get('fileA').files.length && !get('fileB').files.length) throw new Error('请至少选择一份 CSV');
    const [a, b] = await Promise.all([loadSide('fileA', inputs.a), loadSide('fileB', inputs.b)]);
    if (!get('loader').open) return;
    inputs = {a, b};
    refresh();
    get('loader').close();
  } catch (error) {
    get('error').textContent = error.message;
  } finally {
    get('apply').disabled = false;
  }
};

get('export').onclick = () => {
  const blob = new Blob([JSON.stringify(report, null, 2)], {type:'application/json'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'framepacer-report.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
};
get('import').onclick = () => {
  get('upload-form').reset();
  get('error').textContent = '';
  get('loader').showModal();
};
get('explain').onclick = () => get('glossary').showModal();
for (const close of document.querySelectorAll('.close')) close.onclick = () => close.closest('dialog').close();
for (const mode of Object.keys(scenarios)) get(mode).onclick = () => useDemo(mode);
get('swap').onclick = () => {
  inputs = {a:inputs.b, b:inputs.a};
  refresh();
};
get('zoom').onclick = () => {
  zoom = !zoom;
  renderGraph();
};
get('target').onchange = () => refresh(Object.keys(scenarios).find(k => get(k).getAttribute('aria-pressed') === 'true'));
new ResizeObserver(renderGraph).observe(get('graph'));
useDemo('spikes');
