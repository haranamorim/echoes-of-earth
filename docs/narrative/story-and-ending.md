# Story & Ending — Echoes of Earth

**Version:** 2.1  
**Date:** 2026-06-29

---

## Story premise

A genderless human lives aboard a spaceship in deep space. At game start they receive a **mission: return to Earth**. The journey is **linear** and designed as a **≤15-minute demo**: fly, drift, and walk through four stops, collecting elemental **Orbs** and **fuel** while following the loop **move → discover → collect/light → unlock**.

The story is told through **place**, **hazards**, **collectibles**, and the **Earth epilogue** — not through long dialogue.

**Player flow:** Start screen (`START`) → spaceship → journey → Earth epilogue → ending → `Journey again` returns to start screen.

---

## Mission briefing (start of game)

Shown in menu / first mission panel (Space → Mission). Mission is sent by an **Earth signal** — faint, persistent, personal.

> **Signal origin: Earth**  
> You never walked on Earth. But something there is still calling you home.  
> Collect the Orbs. Gather fuel. Answer the signal.

Expanded instructions (menu → Instructions):

> A transmission crossed the silence — weak, but alive.  
> Water. Fire. Moonlight. Then — home.

**Sender:** **Earth signal** — not a person, not military command. A relay still broadcasting from the planet. The Traveler responds because the call is real.

Optional HUD on spawn: pulsing dot labeled *"Earth signal — active"*.

---

## Four Orbs — story role

| Stop | Location | Orb | Name | Ability (lore) | Visual |
|---|---|---|---|---|---|
| 1 | Halley Comet | Orb I | **Waterstone** | Brings rain; restores flow | Blue-white core, soft drip particles |
| 2 | Mars | Orb II | **Fire Stone** | Heat and flame; awakens warmth | Amber core, ember halo |
| 3 | Moon | Orb III | **Moonstone** | Heals; grows plants | Pale glow, green-white pulse |
| 4 | Earth | — | *(all three + arrival)* | Ritual at sprout | Combined light |

Orbs are **not used as weapons** during travel. They are collected, shown in the top-right UI, and activated only in the final cave scene.

---

## Journey structure (5 beats)

```mermaid
flowchart TB
    S[Spaceship — mission start] --> L1[Travel: Asteroid belt]
    L1 --> H[Halley Comet — Waterstone]
    H --> L2[Travel: Black holes]
    L2 --> M[Mars — Fire Stone]
    M --> L3[Travel: Solar flares]
    L3 --> MO[Moon — Moonstone]
    MO --> L4[Travel: Orbital debris]
    L4 --> E[Earth — land]
    E --> W[Walk — ruins]
    W --> C[Cave — sprout ritual]
    C --> END[Reflective ending]
```

### Beat 0 — Spaceship (hub)

- Player learns controls (arrows, Space menu).
- Mission displayed; ghost Orb slots visible top-right.
- First fuel cell nearby or granted — enough to start Leg 1.
- Departure trigger: fly toward Halley route gate / beacon.

### Beat 1 — Halley Comet

- **Environment:** Icy low-poly comet surface; tail particles in background; cool blues.
- **Goal:** Collect **Waterstone** + enough **battery cells** to fuel Leg 2.
- **Mood:** Fragile beauty — water as precious.

### Beat 2 — Mars

- **Environment:** Red dunes, basalt shapes, heat shimmer; amber sky.
- **Goal:** Collect **Fire Stone** + fuel for Leg 3.
- **Mood:** Harsh but alive — fire as survival, not destruction.

### Beat 3 — Moon

- **Environment:** Pale greys, sharp shadows, Earth visible in distance; gentle glow.
- **Goal:** Collect **Moonstone** + fuel for Leg 4.
- **Mood:** Quiet reverence — light that heals.

### Beat 4 — Earth orbit & landing

- **Travel hazard:** Debris, dead satellites, toxic fragments — minimize hits while landing.
- **Note:** Earth already has **oxygen**; no air-collection mechanic.
- **Landing:** Transition from ship to on-foot at crash-safe zone or landing pad ruin.

### Beat 5 — Earth on foot (story climax)

**Tone shift:** Wonder on the journey becomes **weight** on the ground — then **hope** in the cave.

**Walking sequence:**

1. Player exits ship; camera remains centered on Traveler.
2. Landscape: burned forests (stylized low-poly silhouettes), dust, brown palette, abandoned structures as simple geometry — apocalyptic but not graphic horror.
3. A **glowy, floating light** appears ahead — pulses slowly; guides path (Monument Valley / Sky-style visual call).
4. Light leads to **cave entrance** — interior darker, still readable (#121212 family).

**Cave — rebirth ritual (locked order):**

1. Center: a single **plant sprout** in cracked earth — dim, almost dead.
2. Player approaches sprout (auto-trigger when in range).
3. **Sequential Orb restore:**
   - **Waterstone** → rain particles; soil darkens with moisture (~4 sec)
   - **Fire Stone** → warm amber glow; warmth spreads (~4 sec)
   - **Moonstone** → green pulse; sprout grows leaves (~5 sec)
4. Full bloom; cave fills with light (~5 sec).
5. **Circular narrative:** HUD Earth signal pulses — label changes to **`Earth signal — answered`** (same pulse as game start).

**Design rule:** Destruction is shown on the walk; **hope is earned in the cave** — not preached during flight.

---

## Ending copy (reflective, open)

Displayed after sprout animation completes. Target emotions: **reflection, hope, sense of achievement**.

Fade from cave to starfield or wide shot of Earth with first green pinprick.

**Primary text:**

> You brought the elements home.  
> The Earth can breathe again — because you chose to return.

**Achievement line (UI badge or subtitle):**

> Mission complete — a new beginning.

**Secondary text (call to action — reflective, not preachy):**

> What we save is never only a planet.  
> It is the air we share, the life we grow, the home we protect.  
> This was your first step. **Keep going.**

**Closing line:**

> Thank you for playing *Echoes of Earth*.

**Play again:** Subtle text link — `Journey again` — not a prominent button.

**Circular narrative (locked):** Earth signal active at start → Earth signal answered at ritual end. Same pulse animation bookends the journey.

**Emotional target:** Achievement for completing the journey; hope from the sprout; **stronger reflection on human responsibility** — open-ended but with a clear call to care.

---

## Educational / thematic layer

| Journey phase | Theme (shown, not told) |
|---|---|
| Halley — water | Life needs water first |
| Mars — fire | Warmth and energy — used with care |
| Moon — growth | Healing takes time and light |
| Earth — ruins | Consequences of neglect |
| Cave — sprout | Renewal is possible but deliberate |

Avoid on-screen terms: "climate change," "global warming." Use **visual storytelling** on Earth (burned woods, dust, silence) and **hope** in the sprout.

---

## Location micro-beats (no voiceover)

Short environmental storytelling per stop — optional holograms or static props, max one per location.

| Location | Environmental story beat |
|---|---|
| Halley | Frozen probe marked "H₂O — priority" |
| Mars | Abandoned greenhouse dome, cracked |
| Moon | Flag or plaque: "For those who look back" |
| Earth | Child's drawing under dust (faded, not explicit) |

These are optional for v1; ship if scope tight.

---

## Script approval checklist

- [ ] Mission text readable in under 10 seconds
- [ ] Earth walk readable without dialogue
- [ ] Orb ritual clear without tutorial text after first Orb collected
- [ ] Ending copy approved — reflective, not preachy
- [ ] Apocalyptic Earth visuals stylized — no shock imagery
