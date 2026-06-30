# Echoes of Earth — Agent Team

Two specialized Cursor agents for building the game. Skills live in `.cursor/skills/`.

---

## Agents

| # | Agent | Skill | Invoke | Owns |
|---|---|---|---|---|
| **1** | **Engineering** | `eoe-engineering` | `@eoe-engineering` | Bugs, usability, tech, mechanics, playtest |
| **2** | **Visual Design** | `eoe-visual-design` | `@eoe-visual-design` | Look & feel, art, UI, moodboard, polish |

---

## Agent 1 — Engineering

**Fixes everything that breaks or feels wrong to play.**

- Tech bugs (TypeScript, build, runtime errors)
- Gameplay bugs (collision, fuel, hearts, checkpoints, scene transitions)
- Usability (onboarding, controls, menu, feedback, pacing)
- QA against `docs/BUILD_SPEC.md` acceptance checklist

**Key files:** `src/game/Game.ts`, `constants.ts`, `types.ts`, `input.ts`, `audio.ts`, `UI.ts`

**Example prompts:**
- `@eoe-engineering` Hearts don't reset at hub — fix checkpoint logic
- `@eoe-engineering` Run a full bug + usability pass before we ship
- `@eoe-engineering` Menu should pause hazards — verify and fix

---

## Agent 2 — Visual Design

**Refines how the game looks and feels.**

- Low-poly Three.js style, glow, palettes per act
- HUD liquid glass, start screen, ending layout
- Ship / traveler / orbs / sprout silhouettes
- Moodboard alignment (`docs/visual/`)
- Motion, transitions, camera feel

**Key files:** `src/game/SceneManager.ts`, `style.css`, `index.html`, `docs/visual/`

**Example prompts:**
- `@eoe-visual-design` Match Mars hub to Gemini Mars concept
- `@eoe-visual-design` Polish cave ritual lighting and sprout growth
- `@eoe-visual-design` Start screen should match starting screen.png exactly

---

## When to use which

| Situation | Agent |
|---|---|
| Something broken, confusing, or unfair | **1 — Engineering** |
| Looks wrong, flat, off-brand, or not Sky-like enough | **2 — Visual Design** |
| Both (e.g. "landing feels bad") | **1** first (feel/bugs), then **2** (polish) |
| Story copy change | **1** if in `constants.ts` / `Game.ts`; **2** if in `index.html` / CSS |

---

## Workflow

```
Bug / usability report  →  @eoe-engineering
Visual polish pass      →  @eoe-visual-design
Pre-demo ship           →  Engineering pass  →  Visual Design pass  →  Engineering QA
```

---

## Source of truth

1. `docs/BUILD_SPEC.md`
2. `docs/visual/starting screen.png` + `docs/visual/README.md`
3. `docs/narrative/` (copy — Engineering implements, Visual Design styles)

---

## Commands

```bash
npm run dev
npm run build
```

---

## Legacy skills

The following are **merged** into the two agents above (folders kept for reference, use the new skills instead):

- `eoe-gameplay` → **eoe-engineering**
- `eoe-qa` → **eoe-engineering**
- `eoe-narrative` → split: copy in Engineering, presentation in Visual Design
- `eoe-director` → use this doc's routing table instead
