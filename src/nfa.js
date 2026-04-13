// ═══════════════════════════════════════════════════
//  THOMPSON'S CONSTRUCTION ENGINE
// ═══════════════════════════════════════════════════
//
//  NFA fragment shape: { start, accept, states[], transitions[] }
//  Transition shape:   { from, to, label }  — label is 'ε' or a character

let stateCounter = 0;
const newState = () => stateCounter++;

function makeBasic(char) {
  const s = newState(), a = newState();
  return {
    start: s, accept: a,
    states: [s, a],
    transitions: [{ from: s, to: a, label: char }],
    op: `literal '${char}'`
  };
}

function makeEpsilon() {
  const s = newState(), a = newState();
  return {
    start: s, accept: a,
    states: [s, a],
    transitions: [{ from: s, to: a, label: 'ε' }],
    op: 'ε'
  };
}

function concat(f1, f2) {
  return {
    start: f1.start, accept: f2.accept,
    states: [...f1.states, ...f2.states],
    transitions: [...f1.transitions, ...f2.transitions, { from: f1.accept, to: f2.start, label: 'ε' }],
    op: 'concatenation'
  };
}

function union(f1, f2) {
  const s = newState(), a = newState();
  return {
    start: s, accept: a,
    states: [s, a, ...f1.states, ...f2.states],
    transitions: [
      { from: s, to: f1.start, label: 'ε' },
      { from: s, to: f2.start, label: 'ε' },
      { from: f1.accept, to: a, label: 'ε' },
      { from: f2.accept, to: a, label: 'ε' },
      ...f1.transitions,
      ...f2.transitions
    ],
    op: 'union (|)'
  };
}

function kleeneStar(f) {
  const s = newState(), a = newState();
  return {
    start: s, accept: a,
    states: [s, a, ...f.states],
    transitions: [
      { from: s, to: f.start, label: 'ε' },
      { from: s, to: a, label: 'ε' },
      { from: f.accept, to: f.start, label: 'ε' },
      { from: f.accept, to: a, label: 'ε' },
      ...f.transitions
    ],
    op: 'Kleene star (*)'
  };
}

function cloneNFA(f) {
  stateCounter = Math.max(stateCounter, ...f.states) + 1;
  const offset = stateCounter;
  stateCounter += f.states.length + 2;
  const remap = {};
  f.states.forEach((s, i) => { remap[s] = offset + i; });
  return {
    start: remap[f.start],
    accept: remap[f.accept],
    states: f.states.map(s => remap[s]),
    transitions: f.transitions.map(t => ({ from: remap[t.from], to: remap[t.to], label: t.label })),
    op: f.op
  };
}

function plus(f) {
  // a+ = a·a*
  return concat(f, kleeneStar(cloneNFA(f)));
}

function optional(f) {
  const s = newState(), a = newState();
  return {
    start: s, accept: a,
    states: [s, a, ...f.states],
    transitions: [
      { from: s, to: f.start, label: 'ε' },
      { from: s, to: a, label: 'ε' },
      { from: f.accept, to: a, label: 'ε' },
      ...f.transitions
    ],
    op: 'optional (?)'
  };
}

// ═══════════════════════════════════════════════════
//  REGEX PARSER  (recursive descent)
//
//  Grammar:
//    expr   → term ('|' term)*
//    term   → factor+
//    factor → base ('*' | '+' | '?')*
//    base   → char | '(' expr ')' | '\' char
// ═══════════════════════════════════════════════════

class Parser {
  constructor(src) {
    this.src = src;
    this.pos = 0;
    this.steps = [];  // snapshot of NFA after each construction step
  }

  peek()    { return this.src[this.pos]; }
  consume() { return this.src[this.pos++]; }
  atEnd()   { return this.pos >= this.src.length; }

  parse() {
    stateCounter = 0;
    const nfa = this.parseExpr();
    if (!this.atEnd()) throw new Error(`Unexpected '${this.peek()}' at position ${this.pos}`);
    return nfa;
  }

  parseExpr() {
    let left = this.parseTerm();
    while (!this.atEnd() && this.peek() === '|') {
      this.consume();
      const right = this.parseTerm();
      const merged = union(left, right);
      this.steps.push({ ...merged, desc: 'Union: merged two sub-NFA with ε-transitions' });
      left = merged;
    }
    return left;
  }

  parseTerm() {
    let result = null;
    while (!this.atEnd() && this.peek() !== ')' && this.peek() !== '|') {
      const next = this.parseFactor();
      if (result === null) {
        result = next;
      } else {
        const merged = concat(result, next);
        this.steps.push({ ...merged, desc: 'Concat: chained two sub-NFA' });
        result = merged;
      }
    }
    if (result === null) return makeEpsilon();
    return result;
  }

  parseFactor() {
    let base = this.parseBase();
    while (!this.atEnd() && (this.peek() === '*' || this.peek() === '+' || this.peek() === '?')) {
      const op = this.consume();
      if (op === '*') {
        base = kleeneStar(base);
        this.steps.push({ ...base, desc: 'Kleene star: added loop ε-transitions' });
      } else if (op === '+') {
        base = plus(base);
        this.steps.push({ ...base, desc: 'Plus: NFA for f·f*' });
      } else {
        base = optional(base);
        this.steps.push({ ...base, desc: 'Optional: added bypass ε-transition' });
      }
    }
    return base;
  }

  parseBase() {
    if (this.atEnd()) throw new Error('Unexpected end of expression');
    const ch = this.peek();
    if (ch === '(') {
      this.consume();
      const inner = this.parseExpr();
      if (this.atEnd() || this.peek() !== ')') throw new Error('Missing closing parenthesis');
      this.consume();
      return inner;
    } else if (ch === '\\') {
      this.consume();
      if (this.atEnd()) throw new Error('Escape at end of string');
      const escaped = this.consume();
      const nfa = makeBasic(escaped);
      this.steps.push({ ...nfa, desc: `Literal '${escaped}': basic 2-state NFA` });
      return nfa;
    } else if (ch === ')' || ch === '|' || ch === '*' || ch === '+' || ch === '?') {
      throw new Error(`Unexpected operator '${ch}' at position ${this.pos}`);
    } else {
      this.consume();
      const nfa = makeBasic(ch);
      this.steps.push({ ...nfa, desc: `Literal '${ch}': basic 2-state NFA` });
      return nfa;
    }
  }
}

// ═══════════════════════════════════════════════════
//  NFA SIMULATION
// ═══════════════════════════════════════════════════

/**
 * Compute the ε-closure of a set of states.
 * @param {number[]} states
 * @param {Object[]} transitions
 * @returns {Set<number>}
 */
function epsilonClosure(states, transitions) {
  const closure = new Set(states);
  const stack = [...states];
  while (stack.length) {
    const s = stack.pop();
    for (const t of transitions) {
      if (t.from === s && t.label === 'ε' && !closure.has(t.to)) {
        closure.add(t.to);
        stack.push(t.to);
      }
    }
  }
  return closure;
}

/**
 * DFS to find one accepting path through the NFA for the given input.
 * Returns an array of transition objects [{from, to, label}, ...] or null if rejected.
 */
function findAcceptingPath(nfa, input) {
  // Use a queue (BFS) instead of stack (DFS) so we always find a path
  // if one exists. The visited key includes path length to avoid cutting
  // off longer-but-valid ε-paths.
  const queue = [{ state: nfa.start, charIdx: 0, path: [] }];
  const visited = new Set();

  while (queue.length) {
    const { state, charIdx, path } = queue.shift();  // BFS: shift not pop

    const key = `${state}:${charIdx}:${path.length}`;
    if (visited.has(key)) continue;
    visited.add(key);

    // All input consumed and we're at accept state → success
    if (charIdx === input.length && state === nfa.accept) return path;

    // ε-transitions (don't advance charIdx)
    for (const t of nfa.transitions) {
      if (t.from === state && t.label === 'ε') {
        queue.push({ state: t.to, charIdx, path: [...path, t] });
      }
    }

    // Consume next character
    if (charIdx < input.length) {
      const ch = input[charIdx];
      for (const t of nfa.transitions) {
        if (t.from === state && t.label === ch) {
          queue.push({ state: t.to, charIdx: charIdx + 1, path: [...path, t] });
        }
      }
    }
  }
  return null;
}

// ═══════════════════════════════════════════════════
//  LAYOUT  — BFS layering, left-to-right
// ═══════════════════════════════════════════════════

/**
 * Assign {x, y} positions to every state in the NFA.
 * @returns {Object} map from state id → {x, y}
 */
function layoutNFA(nfa) {
  const adj = {};
  nfa.states.forEach(s => (adj[s] = []));
  nfa.transitions.forEach(t => adj[t.from].push(t.to));

  // BFS to assign states to layers
  const layers = [];
  const queue = [nfa.start];
  const seen = new Set([nfa.start]);
  while (queue.length) {
    const layer = [...queue];
    layers.push(layer);
    queue.length = 0;
    for (const s of layer) {
      for (const nb of adj[s]) {
        if (!seen.has(nb)) { seen.add(nb); queue.push(nb); }
      }
    }
  }
  // Catch any disconnected states
  nfa.states.forEach(s => { if (!seen.has(s)) layers.push([s]); });

  const pos = {};
  const xGap = 140, yGap = 90;
  layers.forEach((layer, li) => {
    const yStart = -(layer.length - 1) * yGap / 2;
    layer.forEach((s, si) => {
      pos[s] = { x: li * xGap + 80, y: yStart + si * yGap };
    });
  });
  return pos;
}
