# Neon Surge

Browser-based arcade shooter written in vanilla JavaScript on HTML5 Canvas. No frameworks, no build step, no dependencies.

## Running

Open `index.html` in any modern browser, or serve the directory:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Implementation

The entire game runs from a single IIFE in `game.js` under strict mode, rendering to a 2D canvas context.

| File | Purpose |
| --- | --- |
| `index.html` | Canvas host and entry point |
| `game.js` | Game loop, entities, collision, rendering |
| `style.css` | Layout and presentation |

## Enemy Types

| Entity | Behaviour |
| --- | --- |
| Drone | Basic pursuer |
| Shooter | Ranged attacker |
| Splitter | Divides on destruction |

## Visual Design

Neon palette on a near-black field with a subtle cyan grid. Player and projectiles render cyan, with enemies distinguished by colour: magenta drones, amber shooters, green splitters.
