function shape(parent, tag, attrs, text = '') {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  el.textContent = text;
  parent.append(el);
  return el;
}

// Preserve a narrow spike even when many frames map to one screen pixel.
function tracePath(frames, start, end, x, y, stride) {
  const points = [];
  const append = i => points.push(`${x(i).toFixed(2)},${y(frames[i]).toFixed(2)}`);
  for (let i = start; i <= end; i += stride) {
    let low = i;
    let high = i;
    for (let j = i + 1; j < Math.min(i + stride, end + 1); j++) {
      if (frames[j] < frames[low]) low = j;
      if (frames[j] > frames[high]) high = j;
    }
    append(Math.min(low, high));
    if (low !== high) append(Math.max(low, high));
  }
  if (points.length === 1) points.push(`${x(start) + 1},${y(frames[start])}`);
  return 'M' + points.join(' L');
}

export function drawGraph({ svg, readout, a, b, budget, span, zoom, frame }) {
  const width = svg.clientWidth;
  const height = svg.clientHeight;
  const left = 38, right = width - 18, top = 14, bottom = height - 28;
  const last = Math.max(a.length, b.length) - 1;
  const start = zoom && span ? Math.max(0, span.first - 13) : 0;
  const end = zoom && span ? Math.min(last, span.last + 11) : last;
  const x = i => left + (right - left) * (i - start) / Math.max(1, end - start);
  let max = budget;
  for (let i = start; i <= end; i++) max = Math.max(max, a[i] ?? 0, b[i] ?? 0);
  const step = Math.ceil(max / 5);
  const y = ms => bottom - (bottom - top) * ms / (step * 5);
  const plot = document.createDocumentFragment();
  const line = (x1,y1,x2,y2,attrs) => shape(plot,'line',{x1,y1,x2,y2,...attrs});

  for (let i = 0; i <= 5; i++) {
    const level = y(i * step);
    line(left, level, right, level, {class: 'grid'});
    shape(plot,'text',{x:left-8, y:level+4,'text-anchor':'end'}, i*step);
  }
  const tickCount = Math.min(Math.floor((right-left) / 67), end-start);
  for (let i = 0; i <= tickCount; i++) {
    const pos = start + Math.round((end - start) * i / Math.max(1, tickCount));
    shape(plot,'text',{x:x(pos), y:height-6, 'text-anchor':'middle'}, pos+1);
  }
  if (span) {
    const from = x(span.first-1);
    shape(plot, 'rect', {x:from-2, y:top, width:x(span.last-1)-from+4, height:bottom-top, fill:'#dfefe9'});
  }
  const series = [[a, 'var(--base)'], [b, 'var(--test)']];
  const stride = Math.max(1, Math.ceil((end - start + 1) / (right - left)));
  for (const [frames, color] of series) {
    if (start >= frames.length) continue;
    const d = tracePath(frames, start, Math.min(frames.length - 1, end), x, y, stride);
    shape(plot, 'path', {d, stroke:color, 'stroke-width':frames === a ? 1.5 : 2, class:'line'});
  }
  line(left, y(budget), right, y(budget), {stroke:'#d16d42','stroke-width':1.5,'stroke-dasharray':'6 4'});
  const marker = shape(plot, 'g', {});
  svg.replaceChildren(plot);

  let cursor;
  function inspect(pos) {
    cursor = Math.min(end, Math.max(start, pos));
    marker.replaceChildren();
    shape(marker, 'line', {x1:x(cursor),x2:x(cursor),y1:top,y2:bottom,stroke:'#576e6c','stroke-dasharray':'3 3'});
    for (const [frames, color] of series) {
      if (cursor < frames.length) {
        shape(marker,'circle',{cx:x(cursor),cy:y(frames[cursor]),r:4.5,fill:color,stroke:'white','stroke-width':1.5});
      }
    }
    const label = frames => cursor >= frames.length ? '—' : frames[cursor].toFixed(2) + ' ms';
    const current = document.createElement('strong');
    current.textContent = '第 ' + (cursor+1) + ' 帧';
    const sample = document.createElement('b');
    sample.textContent = 'B  ' + label(b);
    readout.replaceChildren(current, 'A  ' + label(a), sample);
  }
  inspect(frame - 1);
  const surface = svg.parentElement;
  surface.onpointermove = surface.onpointerdown = e => {
    const pixel = e.clientX - svg.getBoundingClientRect().left;
    inspect(start + Math.round((pixel - left) * (end - start) / (right - left)));
  };
  surface.onkeydown = e => {
    const positions = {ArrowLeft:cursor-1, ArrowRight:cursor+1, Home:start, End:end};
    if (Object.hasOwn(positions, e.key)) {
      e.preventDefault();
      inspect(positions[e.key]);
    }
  };
}
