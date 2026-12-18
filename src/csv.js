import { MAX_BYTES, MAX_FRAMES } from './metrics.js';

const headers = new Set(['frame_ms', 'frametime', 'frametime_ms', 'msbetweenpresents']);

function fields(line, delimiter, row) {
  const cells = [];
  let value = '';
  let quoted = false;
  let closed = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted && c === '"' && line[i + 1] === '"') {
      value += '"';
      i++;
    } else if (c === '"') {
      if (quoted) closed = true;
      else if (closed || value.trim()) throw new Error(`第 ${row} 行的引号位置不正确`);
      quoted = !quoted;
    } else if (c === delimiter && !quoted) {
      cells.push(value.trim());
      value = '';
      closed = false;
    } else {
      if (closed && c.trim()) throw new Error(`第 ${row} 行的引号后有多余字符`);
      value += c;
    }
  }
  if (quoted) throw new Error(`第 ${row} 行的引号未闭合，不支持跨行字段`);
  cells.push(value.trim());
  return cells;
}

export function readFrames(csv) {
  if (new TextEncoder().encode(csv).length > MAX_BYTES) throw new Error('文件不能超过 8 MiB');
  const lines = csv.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  const first = lines.findIndex(line => line.trim());
  if (first < 0) throw new Error('CSV 为空');
  const delimiter = lines[first].match(/[,;\t]/)?.[0] ?? ',';
  const header = fields(lines[first], delimiter, first + 1);
  const column = header.findIndex(name => headers.has(name.toLowerCase()));
  const noHeader = column < 0 && header.length === 1 && Number.isFinite(Number(header[0]));
  if (column < 0 && !noHeader) throw new Error('找不到 frame_ms 或 MsBetweenPresents 列');
  const frames = [];
  for (let i = noHeader ? first : first + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const cells = fields(lines[i], delimiter, i + 1);
    if (cells.length !== header.length) throw new Error(`第 ${i + 1} 行的列数与首行不同`);
    const token = cells[noHeader ? 0 : column];
    const ms = Number(token);
    if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(token) || !(ms >= 0.001 && ms <= 60000)) {
      throw new Error(`第 ${i + 1} 行需要 0.001 至 60000 之间的毫秒数`);
    }
    frames.push(ms);
    if (frames.length > MAX_FRAMES) throw new Error('单份样本最多支持 120000 帧');
  }
  if (!frames.length) throw new Error('表头之后没有帧数据');
  return frames;
}

export function toCsv(frames) {
  return ['frame_ms', ...frames, ''].join('\n');
}
