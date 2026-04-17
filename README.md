# Submitted By :
Name : Nency Kataria ,
 Roll No : 2024UCS1583

# ε-NFA Constructor — Thompson's Construction Visualizer

An interactive browser-based tool that converts a regular expression into an ε-NFA (epsilon Non-deterministic Finite Automaton) using **Thompson's Construction**, and visually displays the result. When you test a string, the exact accepting path through the automaton is highlighted in green on the diagram.

---

## What is this project?

In the Theory of Computation, every regular expression has an equivalent finite automaton. **Thompson's Construction** is the standard algorithm for converting a regex into an ε-NFA by building small NFA fragments for each operator and composing them together:

| Operation | Construction |
|-----------|-------------|
| Literal `a` | Two states, one transition labeled `a` |
| Concatenation `ab` | Connect accept of `a`-NFA to start of `b`-NFA via ε |
| Union `a\|b` | New start/accept, ε-transitions to both sub-NFAs |
| Kleene star `a*` | New start/accept, loop back ε-transition |
| Plus `a+` | Equivalent to `a·a*` |
| Optional `a?` | ε-bypass from start to accept |

The tool builds the NFA incrementally and lets you step through each construction operation to see how the automaton grows.

---

## Features

- **Live regex parsing** — the NFA updates as you type
- **Step-by-step construction** — click any step in the sidebar to see the intermediate NFA
- **String acceptance test** — type a string and hit Run; accepted strings highlight the exact path (states + transitions) in green through the automaton
- **Transition table** — auto-generated δ table for every state and symbol
- **Zoom & pan** — scroll to zoom, drag to pan the diagram
- **Supported operators** — `*` `+` `?` `|` `()` `\` (escape)

---

## Project Structure

```
regex-nfa/
├── index.html        ← HTML shell + CSS styles
├── src/
│   ├── nfa.js        ← Thompson's construction engine, parser, simulation, layout
│   └── ui.js         ← SVG renderer, transition table, path highlight, controls
└── README.md
```

### `src/nfa.js` — Core Logic

Contains everything that has nothing to do with the DOM:

- **Thompson's construction primitives** — `makeBasic`, `concat`, `union`, `kleeneStar`, `plus`, `optional`
- **`Parser` class** — recursive-descent regex parser that emits NFA fragments and records build steps
- **`epsilonClosure`** — standard ε-closure computation over a set of states
- **`findAcceptingPath`** — DFS over the NFA that finds one accepting path for a given input string (returns the list of transitions taken, or `null` if rejected)
- **`layoutNFA`** — BFS-based left-to-right positional layout for the SVG

### `src/ui.js` — Rendering & Interaction

Contains everything that touches the DOM or SVG:

- **`drawSVG`** — renders states and transitions as SVG elements
- **`drawState` / `drawEdge`** — individual SVG element builders; edges are tagged with `data-from`/`data-to` attributes for later highlighting
- **`renderTransitionTable`** — builds the HTML δ table dynamically
- **`buildStepsList`** — populates the construction steps panel
- **`highlightPath` / `clearPathHighlight`** — overlays a green glow on the accepting path after a successful test
- **`compile` / `runTest` / `setExpr`** — top-level controllers wired to the UI
- **Drag-to-pan and scroll-to-zoom** — mouse event handlers on the SVG

---

## How to Run

No build step, no dependencies, no server required.

### Option 1 — Open directly in a browser

```bash
# Clone the repo
git clone https://github.com/your-username/regex-nfa.git
cd regex-nfa

# Open in your default browser
open index.html          # macOS
xdg-open index.html      # Linux
start index.html         # Windows
```

> **Note:** Because `index.html` loads `src/nfa.js` and `src/ui.js` via `<script src="...">`, opening the file directly works in most browsers. If you see a CORS error (some browsers block local file imports), use Option 2.

### Option 2 — Serve locally (recommended)

Any static file server works:

```bash
# Python (built-in)
python3 -m http.server 8080
# then open http://localhost:8080

# Node.js (npx, no install needed)
npx serve .
# then open the URL it prints

# VS Code
# Install the "Live Server" extension, right-click index.html → Open with Live Server
```

---

## Usage

1. **Type a regex** in the top-left input field — the NFA updates live.
2. **Click a construction step** in the sidebar to see the automaton at that stage of the build.
3. **Test a string** — type it in the "Test String Acceptance" field and click **Run** (or press Enter).
   - ✓ **Accepted** — the exact path through the NFA is highlighted in green.
   - ✗ **Rejected** — the diagram stays unchanged.
4. **Navigate the diagram** — scroll to zoom, click and drag to pan.

### Supported Regex Syntax

| Syntax | Meaning |
|--------|---------|
| `a` | Literal character |
| `ab` | Concatenation |
| `a\|b` | Union (alternation) |
| `a*` | Kleene star (zero or more) |
| `a+` | One or more |
| `a?` | Zero or one (optional) |
| `(ab)` | Grouping |
| `\*` | Escaped special character |

---

## How the Acceptance Path Works

When you click **Run** on an accepted string, the tool runs a **DFS through the ε-NFA** (`findAcceptingPath` in `nfa.js`) that follows both ε-transitions and character-consuming transitions to find one complete path from the start state to the accept state that spells out the input. The returned list of transitions is then used by `highlightPath` in `ui.js` to draw a green glow on every state and edge along that path.

For rejected strings, no path exists so the diagram is left untouched.

---

## Built With

- Vanilla HTML, CSS, JavaScript — zero dependencies, zero build tools
- SVG for diagram rendering
- [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) + [Syne](https://fonts.google.com/specimen/Syne) from Google Fonts (loaded via CDN; works offline without them, just falls back to system fonts)
