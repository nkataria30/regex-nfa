// ═══════════════════════════════════════════════════
//  SVG RENDERER
// ═══════════════════════════════════════════════════

let currentNFA = null;
let currentPos = null;
let currentStepIdx = -1;
let svgScale = 1;
let svgTranslate = { x: 40, y: 0 };
let allSteps = [];

function renderNFA(nfa, stepDesc) {
  currentNFA = nfa;
  currentPos = layoutNFA(nfa);
  drawSVG(nfa, currentPos, stepDesc);
  renderTransitionTable(nfa);
}

function drawSVG(nfa, pos, stepDesc) {
  const root = document.getElementById('svg-root');
  root.innerHTML = '';

  const svg = document.getElementById('nfa-svg');
  const W = svg.clientWidth || 800;
  const H = svg.clientHeight || 500;

  // Bounding box
  const xs = Object.values(pos).map(p => p.x);
  const ys = Object.values(pos).map(p => p.y);
  const minX = Math.min(...xs) - 60, maxX = Math.max(...xs) + 60;
  const minY = Math.min(...ys) - 60, maxY = Math.max(...ys) + 60;
  const contentW = maxX - minX, contentH = maxY - minY;

  const tx = (W - contentW * svgScale) / 2 - minX * svgScale + svgTranslate.x;
  const ty = (H - contentH * svgScale) / 2 - minY * svgScale + svgTranslate.y;

  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('transform', `translate(${tx},${ty}) scale(${svgScale})`);
  root.appendChild(g);

  // Edges first (so they render behind states)
  const edgeGroups = groupEdges(nfa.transitions);
  for (const [key, transitions] of Object.entries(edgeGroups)) {
    const [f, t] = key.split(':').map(Number);
    drawEdge(g, pos[f], pos[t], transitions.map(tr => tr.label), f, t, f === t);
  }

  // Start-state arrow from the left
  const startPos = pos[nfa.start];
  const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  arrow.setAttribute('x1', startPos.x - 55); arrow.setAttribute('y1', startPos.y);
  arrow.setAttribute('x2', startPos.x - 22); arrow.setAttribute('y2', startPos.y);
  arrow.setAttribute('stroke', '#38d9a9');
  arrow.setAttribute('stroke-width', '2');
  arrow.setAttribute('marker-end', 'url(#arrowhead-start)');
  g.appendChild(arrow);

  // States on top
  nfa.states.forEach(s => drawState(g, pos[s], s, s === nfa.start, s === nfa.accept, nfa));
}

// Group parallel edges between the same pair of states
function groupEdges(transitions) {
  const groups = {};
  for (const t of transitions) {
    const key = `${t.from}:${t.to}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(t);
  }
  return groups;
}

function drawEdge(parent, from, to, labels, fid, tid, isSelf) {
  const isEps   = labels.every(l => l === 'ε');
  const isMixed = !isEps && labels.includes('ε');
  const color  = isEps ? '#a78bfa' : (isMixed ? '#7c9fff' : '#5b8af7');
  const marker = isEps ? 'url(#arrowhead-eps)' : 'url(#arrowhead)';
  const label  = labels.join(',');

  if (isSelf) {
    // Self-loop as a cubic bezier arc above the state
    const cx = from.x, cy = from.y - 22;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M ${cx-18} ${from.y-14} C ${cx-35} ${cy-45} ${cx+35} ${cy-45} ${cx+18} ${from.y-14}`);
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('fill', 'none');
    path.setAttribute('marker-end', marker);
    path.setAttribute('data-from', fid);
    path.setAttribute('data-to', tid);
    path.setAttribute('class', 'nfa-edge-path');
    parent.appendChild(path);
    addEdgeLabel(parent, cx, from.y - 65, label, color);
    return;
  }

  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const R = 22; // state circle radius

  if (Math.abs(dy) > 5 || Math.abs(dx) > 5) {
    const ox  = from.x + dx / len * R,       oy  = from.y + dy / len * R;
    const tx2 = to.x   - dx / len * (R + 3), ty2 = to.y   - dy / len * (R + 3);
    const mx  = (ox + tx2) / 2,              my  = (oy + ty2) / 2;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M ${ox} ${oy} Q ${mx} ${my} ${tx2} ${ty2}`);
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('fill', 'none');
    path.setAttribute('marker-end', marker);
    path.setAttribute('data-from', fid);
    path.setAttribute('data-to', tid);
    path.setAttribute('class', 'nfa-edge-path');
    if (isEps) path.setAttribute('stroke-dasharray', '5,3');
    parent.appendChild(path);
    addEdgeLabel(parent, mx, my - 10, label, color);
  }
}

function addEdgeLabel(parent, x, y, label, color) {
  const tw = label.length * 8 + 8;
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('x', x - tw / 2); bg.setAttribute('y', y - 12);
  bg.setAttribute('width', tw);      bg.setAttribute('height', 16);
  bg.setAttribute('rx', '3');        bg.setAttribute('fill', '#0a0e1a');
  parent.appendChild(bg);

  const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  text.setAttribute('x', x);
  text.setAttribute('y', y);
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('dominant-baseline', 'central');
  text.setAttribute('font-family', "'JetBrains Mono', monospace");
  text.setAttribute('font-size', '12');
  text.setAttribute('fill', color);
  text.textContent = label;
  parent.appendChild(text);
}

function drawState(parent, p, id, isStart, isAccept, nfa) {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('class', 'nfa-state');
  g.setAttribute('data-state', id);
  g.setAttribute('transform', `translate(${p.x},${p.y})`);

  // Outer circle
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('r', '22');
  circle.setAttribute('fill', '#111827');
  circle.setAttribute('stroke', isStart ? '#38d9a9' : (isAccept ? '#ff9f43' : '#5b8af7'));
  circle.setAttribute('stroke-width', isStart ? '2.5' : '1.5');
  g.appendChild(circle);

  // Accept state: inner ring
  if (isAccept) {
    const inner = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    inner.setAttribute('r', '16');
    inner.setAttribute('fill', 'none');
    inner.setAttribute('stroke', '#ff9f43');
    inner.setAttribute('stroke-width', '1.5');
    g.appendChild(inner);
  }

  // Label
  const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('dominant-baseline', 'central');
  label.setAttribute('font-family', "'JetBrains Mono', monospace");
  label.setAttribute('font-size', '11');
  label.setAttribute('font-weight', '600');
  label.setAttribute('fill', isStart ? '#38d9a9' : (isAccept ? '#ff9f43' : '#8892a4'));
  label.textContent = `q${id}`;
  g.appendChild(label);

  // Hover tooltip in info-bar
  g.addEventListener('mouseenter', () => {
    document.getElementById('info-bar').innerHTML =
      `State <span>q${id}</span> &nbsp;|&nbsp; ` +
      (isStart ? '<span style="color:#38d9a9">Start</span> ' : '') +
      (isAccept ? '<span style="color:#ff9f43">Accept</span>' : 'Normal') +
      ` &nbsp;|&nbsp; Transitions: <span>${
        nfa.transitions.filter(t => t.from === id)
          .map(t => `q${id}→q${t.to} on '${t.label}'`)
          .join(', ') || 'none'
      }</span>`;
  });

  parent.appendChild(g);
}

// ═══════════════════════════════════════════════════
//  TRANSITION TABLE
// ═══════════════════════════════════════════════════

function renderTransitionTable(nfa) {
  const symbols = [...new Set(nfa.transitions.map(t => t.label))]
    .sort((a, b) => a === 'ε' ? -1 : b === 'ε' ? 1 : a.localeCompare(b));

  const table = document.getElementById('transition-table');
  table.innerHTML = '';

  const thead = document.createElement('thead');
  const hrow  = document.createElement('tr');
  hrow.innerHTML = `<th>State</th>` + symbols.map(s => `<th>${s}</th>`).join('');
  thead.appendChild(hrow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  nfa.states.sort((a, b) => a - b).forEach(s => {
    const row = document.createElement('tr');
    let cells = `<td>q${s}${s === nfa.start ? ' ▶' : s === nfa.accept ? ' ◎' : ''}</td>`;
    symbols.forEach(sym => {
      const targets = nfa.transitions
        .filter(t => t.from === s && t.label === sym)
        .map(t => `q${t.to}`);
      cells += `<td>${targets.length ? targets.join(',') : '—'}</td>`;
    });
    row.innerHTML = cells;
    tbody.appendChild(row);
  });
  table.appendChild(tbody);
}

// ═══════════════════════════════════════════════════
//  CONSTRUCTION STEPS PANEL
// ═══════════════════════════════════════════════════

function buildStepsList(steps) {
  const container = document.getElementById('steps-list');
  container.innerHTML = '';
  allSteps = steps;

  steps.forEach((step, i) => {
    const div = document.createElement('div');
    div.className = 'step-item';
    div.dataset.idx = i;
    div.innerHTML = `
      <div class="step-num">${i + 1}</div>
      <div class="step-label">${step.desc || step.op}</div>
      <div class="step-op">${step.states.length}q</div>
    `;
    div.addEventListener('click', () => {
      document.querySelectorAll('.step-item').forEach(el => el.classList.remove('active'));
      div.classList.add('active');
      currentStepIdx = i;
      renderNFA(steps[i], step.desc || step.op);
      document.getElementById('step-desc').textContent = `Step ${i + 1}: ${step.desc || step.op}`;
    });
    container.appendChild(div);
  });

  // "Full NFA" entry at the bottom
  if (steps.length > 0) {
    const div = document.createElement('div');
    div.className = 'step-item active';
    div.innerHTML = `
      <div class="step-num" style="background:var(--green);color:#000">★</div>
      <div class="step-label">Full NFA (final)</div>
      <div class="step-op">${steps[steps.length - 1].states.length}q</div>
    `;
    div.addEventListener('click', () => {
      document.querySelectorAll('.step-item').forEach(el => el.classList.remove('active'));
      div.classList.add('active');
      renderNFA(steps[steps.length - 1], 'Full ε-NFA');
      document.getElementById('step-desc').textContent = 'Full ε-NFA';
    });
    container.appendChild(div);
  }
}

// ═══════════════════════════════════════════════════
//  PATH HIGHLIGHT  (acceptance visualisation)
// ═══════════════════════════════════════════════════

/**
 * Highlight the accepting path on the SVG in green.
 * Does nothing for rejected strings — the diagram stays unchanged.
 */
function highlightPath(path) {
  clearPathHighlight();
  if (!path || path.length === 0) return;

  const root  = document.getElementById('svg-root');
  const color = '#38d9a9';

  // Collect all states on this path
  const stateIds = new Set([path[0].from, ...path.map(t => t.to)]);

  // Highlight state circles
  root.querySelectorAll('.nfa-state').forEach(g => {
    if (!stateIds.has(parseInt(g.getAttribute('data-state')))) return;
    const glow = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    glow.setAttribute('r', '26');
    glow.setAttribute('fill', color);
    glow.setAttribute('fill-opacity', '0.2');
    glow.setAttribute('stroke', color);
    glow.setAttribute('stroke-width', '2.5');
    glow.setAttribute('class', 'path-highlight');
    g.insertBefore(glow, g.firstChild);
  });

  // Highlight edges
  path.forEach(t => {
    root.querySelectorAll('.nfa-edge-path').forEach(el => {
      if (parseInt(el.getAttribute('data-from')) === t.from &&
          parseInt(el.getAttribute('data-to'))   === t.to) {
        el.setAttribute('stroke', color);
        el.setAttribute('stroke-width', '3');
        el.classList.add('path-highlight-edge');
      }
    });
  });
}

function clearPathHighlight() {
  const root = document.getElementById('svg-root');
  root.querySelectorAll('.path-highlight').forEach(el => el.remove());
  root.querySelectorAll('.path-highlight-edge').forEach(el => {
    el.classList.remove('path-highlight-edge');
    // Restore original colour: dashed = ε-transition (purple), solid = char (blue)
    el.setAttribute('stroke', el.getAttribute('stroke-dasharray') ? '#a78bfa' : '#5b8af7');
    el.setAttribute('stroke-width', '1.5');
  });
}

// ═══════════════════════════════════════════════════
//  ZOOM & PAN
// ═══════════════════════════════════════════════════

function zoomIn()      { svgScale = Math.min(svgScale * 1.2, 4);   redraw(); }
function zoomOut()     { svgScale = Math.max(svgScale / 1.2, 0.2); redraw(); }
function resetZoom()   { svgScale = 1; svgTranslate = { x: 40, y: 0 }; redraw(); }
function toggleLayout(){ redraw(); } // future: alternate layout algorithms

function redraw() {
  if (currentNFA) drawSVG(currentNFA, currentPos, '');
}

// ═══════════════════════════════════════════════════
//  MAIN CONTROLLER
// ═══════════════════════════════════════════════════

function compile(expr) {
  document.getElementById('error-msg').textContent = '';
  document.getElementById('regex-input').classList.remove('error');
  try {
    const parser = new Parser(expr);
    const nfa    = parser.parse();
    buildStepsList(parser.steps);
    renderNFA(nfa, 'Full ε-NFA');
    document.getElementById('step-desc').textContent = 'Full ε-NFA';
    return nfa;
  } catch (e) {
    document.getElementById('error-msg').textContent = e.message;
    document.getElementById('regex-input').classList.add('error');
    return null;
  }
}

function setExpr(expr) {
  document.getElementById('regex-input').value = expr;
  compile(expr);
}

function runTest() {
  const input  = document.getElementById('test-input').value;
  const result = document.getElementById('test-result');
  if (!currentNFA) {
    result.className   = 'test-result reject';
    result.textContent = 'Build the NFA first';
    return;
  }

  const path     = findAcceptingPath(currentNFA, input);
  const accepted = path !== null;

  result.className   = 'test-result ' + (accepted ? 'accept' : 'reject');
  result.textContent = accepted
    ? `✓ ACCEPTED — "${input}" is in the language`
    : `✗ REJECTED — "${input}" is not in the language`;

  // Re-draw the full NFA, then overlay the green path if accepted
  renderNFA(currentNFA, 'Full ε-NFA');
  if (accepted) highlightPath(path);
}

// ═══════════════════════════════════════════════════
//  DRAG-TO-PAN
// ═══════════════════════════════════════════════════

(function setupDrag() {
  const svg = document.getElementById('nfa-svg');
  let dragging = false, lastX = 0, lastY = 0;

  svg.addEventListener('mousedown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('mousemove', e => {
    if (!dragging) return;
    svgTranslate.x += e.clientX - lastX;
    svgTranslate.y += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    redraw();
  });
  window.addEventListener('mouseup', () => { dragging = false; });

  svg.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.deltaY < 0) zoomIn(); else zoomOut();
  }, { passive: false });
})();

// ═══════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════

window.addEventListener('load', () => {
  compile(document.getElementById('regex-input').value);

  document.getElementById('regex-input').addEventListener('input', function () {
    compile(this.value);
  });

  document.getElementById('test-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') runTest();
  });

  window.addEventListener('resize', () => {
    if (currentNFA) drawSVG(currentNFA, currentPos, '');
  });
});
