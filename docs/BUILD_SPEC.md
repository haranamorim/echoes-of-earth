# Echoes of Earth — Complete Build Specification

**Version:** 3.0 (export-ready)  
**Date:** 2026-06-29  
**Status:** Approved — build from scratch using this document only

---

## How to use this document

This is a **self-contained build spec** for implementing *Echoes of Earth* from scratch. Another AI or developer should not need external context. Follow sections in order during implementation. Phased build plan is in §16.

**Game in one sentence:** A 15-minute web demo where a genderless traveler pilots a rounded spaceship across four worlds, collects three elemental Orbs while dodging hazards, and restores life on a ruined Earth — answering an Earth signal that called them home.

---

## 1. Executive summary

| Property | Value |
|---|---|
| **Title** | Echoes of Earth |
| **Format** | Single-player web demo, **≤15 minutes** |
| **Platform** | Web browser — **Three.js** (r128+ or latest stable) |
| **Genre** | Linear exploration + light dodge navigation |
| **Core loop** | **Move → Discover → Collect/Light → Unlock (Reward)** |
| **Verbs** | Fly · Walk · Drift / Collect / Restore |
| **Mission giver** | **Earth signal** (circular narrative — bookends game) |
| **Win** | Restore 3 Orbs at Earth sprout → open ending |
| **Fail** | 6th hazard hit **or** fuel = 0% mid-leg → checkpoint restart |
| **Difficulty** | Forgiving — wide gaps, slow hazards |
| **Movement** | Sky-like float — gentle drift, soft momentum |
| **Aesthetic** | Low-poly 3D, glow accents, `#121212` cosmos |
| **References** | Sky: Children of the Light, Monument Valley, Mario Galaxy |

---

## 2. Tech stack

| Layer | Choice |
|---|---|
| **Renderer** | Three.js |
| **Language** | TypeScript or JavaScript (ES modules) |
| **Bundler** | Vite (recommended) |
| **UI overlay** | HTML/CSS for HUD (liquid glass) — not Three.js text |
| **Audio** | Web Audio API or Howler.js |
| **Target** | 60 fps, 1920×1080 down to 1280×720 |
| **Input** | Keyboard only v1: Arrow keys + Space |
| **Save** | None required — single session demo |

### Suggested project structure

```
echoes-of-earth/
├── index.html
├── package.json
├── src/
│   ├── main.ts
│   ├── game/
│   │   ├── Game.ts              # state machine
│   │   ├── scenes/              # one file per major scene
│   │   ├── entities/            # Ship, Traveler, hazards, pickups
│   │   ├── systems/             # fuel, hearts, collision, camera
│   │   └── ui/                  # HUD, menu
│   ├── audio/
│   └── assets/                  # gltf, textures, audio
└── public/
```

---

## 3. Locked design decisions (do not change without author approval)

| # | Decision | Value |
|---|---|---|
| D1 | Session length | ≤15 min |
| D2 | Structure | Linear — no branching |
| D3 | Stops | Halley → Mars → Moon → Earth |
| D4 | Travel leg duration | **30 seconds each** (4 legs) |
| D5 | Mission sender | **Earth signal** |
| D6 | Circular narrative | Earth signal pulses at **start** and **end** |
| D7 | Ship shape | **Rounded, minimal** (Sky-like) |
| D8 | Earth ruins | Light silhouettes only |
| D9 | Earth landing | Automatic fade → walk |
| D10 | Orb ritual order | Waterstone → Fire Stone → Moonstone (sequential) |
| D11 | Earth oxygen | Already present — no air mechanic |
| D12 | Play again | Subtle text link only |
| D13 | Menu | Space key — **pauses** gameplay |
| D14 | Palette | Distinct per act (see §10) |
| D15 | End emotion | Reflection + hope + achievement + care CTA |

---

## 4. Core loop

```
MOVE  →  DISCOVER  →  COLLECT/LIGHT  →  UNLOCK (reward)
  ↑___________________________________________________|
                  (repeats each stop)
```

| Phase | Move | Discover | Collect | Unlock |
|---|---|---|---|---|
| Travel leg (30s) | Fly/drift ship | Gap in hazards | Optional light fragments in risk lane | Arrive at hub |
| Hub (~2 min) | Fly/walk hub | Glow on Orb/batteries | Orb + 3 batteries + fragments | Departure gate opens |
| Earth walk (~90s) | Walk | Floating guide light | — | Cave entrance |
| Cave | Walk to sprout | Dim plant | Restore Orbs in order | Ending |

---

## 5. Controls & camera

### Input

| Key | Action |
|---|---|
| **↑ ↓ ← →** | Move ship or character (all 4 directions) |
| **Space** | Toggle menu (pauses game) |

### Movement feel

- **Sky-like float:** ship coasts slightly after input release (drift).
- Soft acceleration/deceleration — not arcade-snappy.
- Walk speed ≈ 70% of ship speed.
- Bottom-right HUD always shows arrow key icons.

### Camera

- Ship or Traveler **always centered** on screen; world scrolls.
- Smooth follow with light lerp (~0.08–0.12).
- Travel legs: slight zoom-out for hazard readability.

---

## 6. Protagonist & ship

### The Traveler

- Genderless low-poly humanoid.
- Silent — no voice acting.
- Soft edge glow.
- Appears on-foot only on Earth (after auto landing transition).

### Spaceship

- **Rounded, minimal** silhouette — soft capsule / bell shape (Sky-inspired).
- No sharp angles or military detail.
- Small scale — feels personal, not a fighter.
- Soft engine glow trail during drift.
- Same arrow controls as character.

---

## 7. Mission & circular narrative

### Start — Earth signal received

On game load, HUD shows pulsing indicator:

**`Earth signal — active`** (top area, soft green-white pulse)

Menu → Mission text:

> **Signal origin: Earth**  
> You never walked on Earth. But something there is still calling you home.  
> Collect the Orbs. Gather fuel. Answer the signal.

Menu → Instructions:

> A transmission crossed the silence — weak, but alive.  
> Water. Fire. Moonlight. Then — home.

### End — signal answered (circular bookend)

After sprout bloom animation completes:

1. Same **Earth signal** pulse appears on HUD (identical to start).
2. Label changes: **`Earth signal — answered`**
3. Single soft pulse syncs with sprout glow.
4. Fade to ending text (§14).

This closes the narrative loop: signal called → player answered.

---

## 8. Orbs — collection order & abilities

| Order | Location | Orb | Ability (visual in ritual) | UI slot |
|---|---|---|---|---|
| 1 | Halley Comet | **Waterstone** | Makes rain fall on soil | Slot 1 |
| 2 | Mars | **Fire Stone** | Creates fire / heat | Slot 2 |
| 3 | Moon | **Moonstone** | Heals; makes plants grow | Slot 3 |
| 4 | Earth (cave) | *(ritual)* | All three restore sprout | Slot 4 = "complete" |

**Orb visuals:**

| Orb | Shape cue (colorblind) | Color | Particles |
|---|---|---|---|
| Waterstone | Droplet facet | Blue-white | Drip, mist |
| Fire Stone | Spike / flame | Amber | Embers |
| Moonstone | Crescent core | Pale green-white | Soft pulse |

Orbs are **not used during travel** — display only in top-right HUD until cave ritual.

---

## 9. Complete game flow (scene list)

| # | Scene ID | Duration target | Description |
|---|---|---|---|
| **0** | **`start_screen`** | User-paced | Title + START button — see `docs/visual/starting screen.png` |
| 1 | `spaceship_hub` | ~60s | Spawn, Earth signal HUD, collect starter fuel, depart |
| 2 | `leg_01_asteroids` | **30s** | Dodge slow meteors → Halley |
| 3 | `hub_halley` | ~2 min | Collect Waterstone + 3 batteries |
| 4 | `leg_02_blackholes` | **30s** | Navigate gravity pulls → Mars |
| 5 | `hub_mars` | ~2 min | Collect Fire Stone + 3 batteries |
| 6 | `leg_03_solarflares` | **30s** | Dodge telegraphed flares → Moon |
| 7 | `hub_moon` | ~2 min | Collect Moonstone + 3 batteries |
| 8 | `leg_04_debris` | **30s** | Dodge debris → Earth atmosphere |
| 9 | `earth_land` | ~15s | Auto transition: land → fade → on foot |
| 10 | `earth_walk` | ~90s | Follow guide light through light ruins |
| 11 | `cave_ritual` | ~60s | Sequential Orb restore → sprout grows |
| 12 | `ending` | ~30s | Signal answered + text + subtle replay link |

**Total gameplay (after START): ≤15 minutes** — start screen time excluded.

---

## 9b. Start screen specification

**Canonical reference:** `docs/visual/starting screen.png`

| Element | Implementation |
|---|---|
| Background | `#121212` solid (minimal — no stars on title screen per reference) |
| Title line 1 | `ECHOES OF` — white, medium weight, smaller |
| Title line 2 | `EARTH` + ® — white, bold, larger |
| CTA | Pill button `START` — grey `#909090`, white text, centered |
| Input | Click START · **Enter** · **Space** (before gameplay Space = menu only) |
| Footer | `Built by Haran & Shreya 2026 – V1` — `#666666`, bottom center |
| Transition | Fade to black → `spaceship_hub` · Earth signal HUD activates |

**Replay:** Ending `Journey again` returns to **start screen**, not directly to ship.

---

## 10. Visual specification

**Inspiration folder:** `docs/visual/` — see `docs/visual/README.md` for moodboard index and per-file mapping.

### Orbs (art reference)

Use spiritual-stone **frame + glowing gem** language from `docs/visual/images-4.jpg` and `images-3.jpg`. See `docs/visual/README.md` for per-Orb colors.

### Global

- Background/canvas: **`#121212`**
- Cosmos: subtle gradients, cosmic dust, minimal star dots (not dense starfield)
- Style: low-poly 3D — simple shapes for environment, richer detail on Orbs/ship/sprout
- Glow on all interactables and hazards
- Fluid transitions — avoid hard cuts

### Per-act palette

| Act | Location | Colors | Mood |
|---|---|---|---|
| 0 | Deep space / ship | Charcoal, soft stars | Departure |
| 1 | Halley Comet | Ice blue, white, cyan | Water, fragile |
| 2 | Mars | Rust, amber, heat shimmer | Warmth |
| 3 | Moon | Silver-grey, earthshine, pale green | Healing light |
| 4 | Earth surface | Brown, dust, ash silhouettes | Weight |
| 5 | Cave | `#121212` → green-gold bloom | Rebirth |

### Earth surface (locked: light ruins)

- Burned forest **silhouettes** only — simple dark shapes
- Dust particles, brown fog tint
- No dense rubble, bodies, or shock imagery
- Single path — floating warm light guides to cave

### Ship

- Rounded, minimal, soft glow exhaust
- Fits Sky-like aesthetic — not angular

---

## 11. HUD & UI specification

### Layout

```
┌──────────────────────────────────────────────┐
│ ♥♥♥♥♥  [Fuel ████░░]    [○ ○ ○ ○]  [● Earth signal] │
│                                              │
│                  ◆ Ship / Traveler           │
│                     (centered)               │
│                                              │
│ [Menu]                         [↑ ← ↓ →]    │
└──────────────────────────────────────────────┘
```

| Position | Element |
|---|---|
| Top-left | Fuel gauge (liquid glass pill) |
| Top-center or near fuel | 5 hearts |
| Top-right | 4 Orb slots (ghost circles until collected) |
| Top area | Earth signal indicator (pulse) |
| Bottom-left | Menu button |
| Bottom-right | Arrow key hints |

### Liquid glass style (all buttons/panels)

| Property | Value |
|---|---|
| Shape | Pill — `border-radius: 9999px` |
| Background | `#DBDBDB` at **70% opacity** |
| Effect | `backdrop-filter: blur(12px)` |
| Text | `#FFFFFF` |
| Border | Optional 1px white 10% opacity |

### Menu (Space — pauses game)

Three tabs/sections:

1. **Instructions** — Arrows to move. Space for menu. Collect fuel and Orbs. Avoid hazards — 5 hits max.
2. **Mission** — Dynamic per stop (see §15).
3. **Goals** — Checklist: ☐ Collect Orb ☐ Collect 3 batteries ☐ Reach next world

---

## 12. Mechanics

### Hearts

- 5 hearts per travel leg.
- 6th collision → checkpoint restart at **last completed hub**.
- Hearts restore to full on hub arrival.
- Earth walk and cave: **no damage**.

### Fuel

- Drains continuously during travel legs only.
- **0% fuel mid-leg** = same fail as 6th heart → checkpoint restart.
- Warning at 20%: gauge pulses + soft tone.
- Refuel by collecting **battery cells** at hubs (3 required per hub on main path).
- **Light fragments:** smaller pickups — fractional fuel; in hubs (2–3) and optional travel risk lanes (1–2).

### Checkpoint table

| Failed during… | Restart at |
|---|---|
| Leg 1 (asteroids) | `spaceship_hub` |
| Leg 2 (black holes) | `hub_halley` |
| Leg 3 (solar flares) | `hub_mars` |
| Leg 4 (debris) | `hub_moon` |
| Earth landing | `leg_04_debris` start |

**On restart:** Orbs retained. Hearts full. Fuel full.

### Difficulty (forgiving)

- Wide gaps between asteroids/debris.
- Slow hazard speeds.
- Solar flares telegraph **≥1.5 sec** before firing.
- Black hole pull: noticeable but escapable with drift.
- Leg corridor length tuned for **30 sec** at normal drift speed.

---

## 13. Travel legs (30 seconds each)

### Leg 1 — Asteroid belt (Ship → Halley)

| Property | Spec |
|---|---|
| Duration | **30 sec** |
| Hazards | Slow-moving grey-brown asteroids |
| Goal | Dodge — collision = −1 heart |
| Feel | Readable lanes; Mario Galaxy clarity |
| Audio | Low rumble near-miss; thud on hit |
| End trigger | Reach Halley docking zone |

### Leg 2 — Black holes (Halley → Mars)

| Property | Spec |
|---|---|
| Duration | **30 sec** |
| Hazards | 2–3 black holes with gravity pull |
| Goal | Don't enter event horizon radius |
| Feel | Curved drift — fight pull with arrows |
| Fail per hole | −1 heart + knockback (not instant reset) |
| Visual | Dark sphere, violet accretion ring, particle streams inward |

### Leg 3 — Solar flares (Mars → Moon)

| Property | Spec |
|---|---|
| Duration | **30 sec** |
| Hazards | Amber fire beams crossing lane |
| Goal | Time movement between telegraphed bursts |
| Telegraph | **≥1.5 sec** — rising audio whine + visual brightening |
| Audio | 32-bit accent on successful pass |

### Leg 4 — Orbital debris (Moon → Earth)

| Property | Spec |
|---|---|
| Duration | **30 sec** |
| Hazards | Dead satellites, panels, toxic fragments |
| Goal | Reach atmosphere with minimal hits (cosmetic "Gentle landing" if ≤1 hit) |
| Visual | Brown smog tint near Earth |
| End | Cross atmosphere line → auto land sequence |

---

## 14. Hub specifications (Halley, Mars, Moon)

Each hub:

- **1 screen** wide — player sees Orb glow within 10 sec of landing.
- **3 battery cells** on main path (required).
- **2–3 light fragments** optional (side paths).
- **1 Orb** at core.
- **Departure gate** unlocks after Orb collected + minimum 3 batteries.
- **1 optional story prop** (low priority).

| Hub | Orb | Palette | Optional prop |
|---|---|---|---|
| Halley | Waterstone | Ice blue | Frozen probe "H₂O" |
| Mars | Fire Stone | Rust/amber | Cracked greenhouse dome |
| Moon | Moonstone | Silver/green | Plaque "For those who look back" |

---

## 15. Earth sequence

### Landing (automatic)

1. Leg 4 ends at atmosphere.
2. Brief descent (3–5 sec) — no player control.
3. Fade to brown tint.
4. Traveler spawns on foot near landed ship (rounded, minimal, in background).

### Walk (~90 sec)

- Arrows to move; guide **floating light** ahead (warm white-green bob).
- Environment: light ruin silhouettes, dust — no combat.
- No hearts, no fuel drain.
- Path leads to cave entrance.

### Cave ritual — Orb order (locked)

Player approaches dim **sprout** in cracked earth. Sequential auto-play (or hold to advance):

| Step | Orb | Animation | Duration |
|---|---|---|---|
| 1 | **Waterstone** | Rains on soil; sprout stirs | ~4 sec |
| 2 | **Fire Stone** | Warm amber glow; soil warms | ~4 sec |
| 3 | **Moonstone** | Green pulse; sprout grows leaves | ~5 sec |
| 4 | **All** | Full bloom; cave fills with light | ~5 sec |
| 5 | **Signal** | HUD: `Earth signal — answered` — one pulse | ~2 sec |

Orb UI slots 1–3 empty as each is "spent" into sprout. Slot 4 fills with checkmark/glow.

### Ending text

Fade to wide shot — Earth with single green point of light.

> **You brought the elements home.**  
> **The Earth can breathe again — because you chose to return.**
>
> *Mission complete — a new beginning.*
>
> What we save is never only a planet.  
> It is the air we share, the life we grow, the home we protect.  
> This was your first step. **Keep going.**
>
> Thank you for playing *Echoes of Earth*.

Subtle text link below: `Journey again` (restarts game).

---

## 16. Dynamic mission text (menu)

| Stop | Mission line |
|---|---|
| Start | Answer the Earth signal. Reach Halley Comet. |
| Halley | Collect the Waterstone. Gather fuel. Continue to Mars. |
| Mars | Collect the Fire Stone. Gather fuel. Continue to the Moon. |
| Moon | Collect the Moonstone. Gather fuel. Return to Earth. |
| Earth | Follow the light. Restore what was lost. |

---

## 17. Audio direction

| Layer | Spec |
|---|---|
| **Bed** | Ethereal space + minimal dubtechno (soft kick, long reverb) |
| **Per location** | Halley: icy pad / Mars: warm bass / Moon: sparse bells / Earth: hollow drone |
| **SFX accents** | 32-bit chiptune on collect, menu, heart loss |

| Event | Sound |
|---|---|
| Orb collected | Bright chime + bit-crush sparkle |
| Battery collected | Soft click + rising tone |
| Light fragment | Light ping |
| Heart lost | Muted thud |
| Fuel warning | Low pulse at 20% |
| Solar flare telegraph | Rising whine |
| Ritual step 1 | Water rain layer |
| Ritual step 2 | Warm fire pad |
| Ritual step 3 | Green bloom chime |
| Signal answered | Same tone as start signal — bookend |

---

## 18. Five design lenses (acceptance)

| Lens | Pass criteria |
|---|---|
| **Onboarding** | New player moves and reaches Halley in 30 sec without help |
| **Feedback** | Every hit, collect, and heart loss has audio + visual response |
| **Tension** | Each leg feels different; flares telegraphed; pull escapable |
| **Progression** | Palette/hazard/orb changes each stop; Earth tone shift |
| **Craft** | Transitions fluid; cave ritual is visual peak; glass UI consistent |

---

## 19. Implementation phases (recommended build order)

### Phase 0 — Start screen

- Match `docs/visual/starting screen.png` layout
- START → fade to spaceship hub

### Phase 1 — Vertical slice (prove feel)

- `#121212` space scene
- Rounded ship with Sky-float movement
- 30 sec asteroid leg
- Basic HUD (fuel, hearts, arrows, glass menu)
- One battery pickup + fuel drain

### Phase 2 — Full travel loop

- All 4 legs (30s each) + checkpoint restart
- Earth signal HUD pulse

### Phase 3 — Hubs & Orbs

- Halley, Mars, Moon hubs (1 screen each)
- 3 Orbs + battery/fragment collection
- Top-right Orb ghost slots

### Phase 4 — Earth epilogue

- Auto land → walk → guide light → cave
- Sequential ritual animation
- Circular signal bookend + ending text

### Phase 5 — Craft pass

- Per-act palettes
- Audio loops + SFX
- Transitions polish
- Playtest to **≤15 min**

---

## 20. Out of scope (do not build in v1)

- Multiplayer
- Gamepad / touch controls
- Voice acting
- Save/load
- Branching narrative
- Combat weapons
- Terms "climate change" / "global warming" on screen
- Graphic horror on Earth
- Score leaderboards
- Fourth collectible Orb (Earth = ritual only)

---

## 21. Acceptance checklist (definition of done)

- [ ] Start screen matches `starting screen.png` reference
- [ ] START begins game; replay returns to start screen
- [ ] Playable in browser, no install
- [ ] Full run ≤15 minutes (after START)
- [ ] 4 travel legs × 30 seconds each
- [ ] 3 Orbs collected in order: Halley → Mars → Moon
- [ ] Cave ritual: Water → Fire → Moon → bloom
- [ ] Earth signal at start AND end (circular)
- [ ] 5 hearts + fuel fail with fair checkpoint
- [ ] Rounded minimal ship
- [ ] HUD matches §11 layout and glass style
- [ ] Ending copy matches §14 exactly
- [ ] Forgiving difficulty — completable in 1–2 tries
- [ ] 60 fps on mid-range laptop

---

## 22. All copy reference (quick)

**Start signal HUD:** `Earth signal — active`  
**End signal HUD:** `Earth signal — answered`  
**Replay link:** `Journey again`  
**Leg 4 praise:** `Gentle landing` (if ≤1 hit)

---

*End of build specification v3.0*
