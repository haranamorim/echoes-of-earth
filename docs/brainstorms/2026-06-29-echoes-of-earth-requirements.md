---
date: 2026-06-29
topic: echoes-of-earth
title: Echoes of Earth — Game Requirements
version: 3.0
---

# Echoes of Earth — Game Requirements

## Summary

Echoes of Earth is a **15-minute web demo** for a single player. A genderless human on a spaceship must **return to Earth** across four linear stops — Halley Comet, Mars, Moon, and Earth — following the core loop: **move → discover → collect/light → unlock (reward)**. The player flies, drifts, and walks; collects Orbs, fuel cells, and light fragments; and restores life in a cave ritual. Failure occurs at **5 hazard hits** or **fuel depletion** mid-journey — both restart from the last stop. The ending delivers **reflection, hope, and achievement** through an open close. Build is deferred until documentation is approved.

---

## Design charter (locked)

| Decision | Choice |
|---|---|
| **Session** | Single player; **max 15 minutes** (demo) |
| **Core loop** | Move → Discover → Collect/Light → Unlock (Reward) |
| **Primary verb** | **Fly · Walk · Drift** — fluid movement across ship, travel, and Earth |
| **Secondary verb** | **Collect** — Orbs, fuel batteries, light fragments |
| **Tertiary verb** | **Restore** — place Orbs at sprout; unlock rebirth ending |
| **Win state** | Retrieve all elements, reach Earth, complete ritual, open ending |
| **Fail state** | 5 hits on a travel leg **or** fuel hits zero mid-journey → restart last stop |
| **MVP scope** | 4 stops: Halley, Mars, Moon, Earth |
| **End emotion** | Reflection, hope, sense of achievement |
| **Platform** | Web browser |
| **Narrative** | Linear (no hub branching) |
| **Experience goals** | Fluid, short, engaging, delightful, emotional, thought-provoking |

---

## Problem Frame

The project needs a single source of truth that merges story, mechanics, UI, audio, and quality lenses before implementation. An earlier concept (signal hunting, archivist protagonist, wonder-only ending) is **superseded** by the journey-or-rebirth design described here and in linked docs.

The game must remain **self-explanatory** (onboarding lens), **responsive** (feedback lens), **engaging** (tension lens), **escalating** (progression lens), and **intentional** (craft lens) — within a low-poly, glow-rich visual style inspired by Sky, Monument Valley, and Mario Galaxy.

---

## Key Decisions

- **Protagonist:** Genderless Traveler on a spaceship — see `docs/narrative/character-bible.md`.
- **Goal:** Collect Orbs and fuel; restore Earth via sprout ritual — see `docs/narrative/story-and-ending.md`.
- **Structure:** Linear — 4 stops + 4 travel legs + Earth walk + cave ritual.
- **Failure:** 5 hearts per leg **or** fuel depletion → restart last stop — see `docs/design/mechanics-and-challenges.md`.
- **Controls:** Arrow keys (all directions); Space opens menu (pauses gameplay).
- **Camera:** Player / ship always screen-centered.
- **Visual / UI:** `#121212` cosmos, liquid glass UI — see `docs/design/visual-and-ui-spec.md`.
- **Pacing:** Tuned for **≤15 min** first-time completion — see pacing budget in mechanics doc.
- **Ending:** Reflection + hope + achievement; open close (not a sealed victory).

---

## Document map

| Document | Contents |
|---|---|
| `docs/narrative/character-bible.md` | Traveler identity, arc, voice |
| `docs/narrative/story-and-ending.md` | Mission, Orbs, locations, Earth epilogue, ending text |
| `docs/design/mechanics-and-challenges.md` | Hearts, fuel, legs, hazards, hubs |
| `docs/design/visual-and-ui-spec.md` | Art direction, UI layout, audio, glass style |
| `docs/BUILD_SPEC.md` | **Export-ready build spec — hand to implementation AI** |

---

## Journey overview

```mermaid
flowchart LR
    subgraph stops [Stops — collect Orb + batteries]
        H[Halley — Waterstone]
        MA[Mars — Fire Stone]
        MO[Moon — Moonstone]
        E[Earth — ritual]
    end
    subgraph legs [Travel legs — fuel drains, hazards]
        L1[Asteroid belt]
        L2[Black holes]
        L3[Solar flares]
        L4[Orbital debris]
    end
    S[Spaceship] --> L1 --> H --> L2 --> MA --> L3 --> MO --> L4 --> E
```

---

## Actors

- A1. **Player** — controls Traveler and ship.
- A2. **Traveler** — silent protagonist; mission shown via UI.
- A3. **Earth signal** — mission source; faint transmission that sets the journey in motion.

---

## Key Flows

- F1. **Game start**
  - **Trigger:** Load game.
  - **Steps:** Spawn on spaceship → show controls hint → ghost Orbs top-right → mission in menu.
  - **Outcome:** Player launches Leg 1.
  - **Covered by:** R1, R2, R3

- F2. **Core loop beat** (repeats each stop)
  - **Trigger:** Enter new area (hub or leg).
  - **Steps:** **Move** (fly/drift/walk) → **Discover** (glow, signal, path) → **Collect/Light** (Orb, batteries, fragments) → **Unlock** (next leg gate opens, UI reward).
  - **Outcome:** Player advances linearly with visible reward.
  - **Covered by:** R4, R8, R9, R10

- F3. **Travel leg**
  - **Trigger:** Leave hub toward next stop.
  - **Steps:** Fuel drains → hazards active → hearts on collision OR fuel empty → reach gate or checkpoint restart.
  - **Outcome:** Arrive at hub or restart last stop.
  - **Covered by:** R5, R6, R7

- F4. **Hub collection**
  - **Trigger:** Land at stop.
  - **Steps:** Discover Orb + batteries + light fragments → collect → hearts refill → unlock departure gate.
  - **Outcome:** Orb slot fills; fuel sufficient for next leg.
  - **Covered by:** R8, R9, R10

- F5. **Earth landing → walk**
  - **Trigger:** Complete Leg 4.
  - **Steps:** Land → walk mode → discover glow path → follow through ruins → cave entrance.
  - **Outcome:** Player reaches sprout.
  - **Covered by:** R11, R12

- F6. **Cave ritual & ending**
  - **Trigger:** Player at sprout with 3 Orbs.
  - **Steps:** Restore Orbs → growth animation → unlock ending → achievement copy.
  - **Outcome:** Reflection, hope, achievement; open close.
  - **Covered by:** R13, R14, R15

---

## Requirements

**Onboarding**

- R1. Player understands arrow movement within 30 seconds without external help.
- R2. Bottom-right always shows arrow key hints.
- R3. Space opens menu with instructions and current mission.

**Feedback**

- R4. Every collision, pickup, and heart loss produces immediate audio and visual feedback.
- R5. Fuel gauge updates continuously during travel legs.
- R6. Orb collection updates top-right slots with distinct SFX per Orb.

**Tension & failure**

- R7. Player has 5 hearts per travel leg; 6th hazard hit restarts from last completed stop.
- R7b. Fuel reaching zero mid-leg restarts from last completed stop (same checkpoint as heart loss).
- R8. Each travel leg uses a **different** hazard type (asteroids, black holes, flares, debris).
- R9. Solar flares telegraph before firing (minimum 1 second warning).

**Progression & pacing**

- R10. Three Orbs collected at Halley, Mars, Moon; Earth is restore ritual only.
- R11. Each location hub has unique palette and audio loop.
- R12. Earth surface shifts to brown apocalyptic tone; cave shifts to rebirth color.
- R12b. Full demo completable in **≤15 minutes** on first successful run.

**Story & ending**

- R13. Earth walk follows a visible floating light to the cave without extra waypoint UI.
- R14. Ending delivers reflection, hope, and achievement — see `docs/narrative/story-and-ending.md`.
- R15. Destruction on Earth is stylized low-poly — not graphic horror.

**Controls & camera**

- R16. Arrow keys move ship and character in all four directions.
- R17. Player / ship remains screen-centered at all times.

**UI**

- R18. Top-left: fuel gauge. Top-right: Orb slots with ghosts. Bottom-left: Menu. Bottom-right: key hints.
- R19. Buttons use liquid glass: `#DBDBDB` 70% opacity, pill radius, blur, `#FFFFFF` text.

**Visual & audio**

- R20. Space background base `#121212` with minimal stars and cosmic gradients.
- R21. Audio: ethereal space tone, minimal dubtechno bed, 32-bit accent SFX on key events.

**Platform**

- R22. Runs in modern web browser; target 60 fps on mid-range laptop.

**Design lenses**

- R23. Onboarding: stranger completes Leg 1 or reaches Halley without asking how to play.
- R24. Feedback: every hazard hit and pickup is perceivable.
- R25. Tension: black hole pull and flare telegraph create distinct pressure per leg.
- R26. Progression: hazard type and palette change each leg.
- R27. Craft: transitions between hub and travel feel fluid; cave ritual is the visual peak.

---

## Acceptance Examples

- AE1. **Covers R1, R2, R3.**
  - **Given:** New player, no briefing.
  - **When:** 30 seconds of play.
  - **Then:** Player moves ship and opens menu.

- AE2. **Covers R7, R7b, R8.**
  - **Given:** Player on Leg 2 with 5 hearts and low fuel.
  - **When:** 6th collision **or** fuel hits zero.
  - **Then:** Restart at Halley hub with Orbs retained.

- AE3. **Covers R12b.**
  - **Given:** Player completes demo without failing.
  - **When:** Timer ends at credits.
  - **Then:** Elapsed time ≤15 minutes.

- AE4. **Covers R13, R14.**
  - **Given:** Player reached cave with 3 Orbs.
  - **When:** Ritual completes.
  - **Then:** Sprout animation plays; ending text appears; tone is reflective not preachy.

- AE5. **Covers R18, R19.**
  - **Given:** Gameplay HUD visible.
  - **When:** Player inspects corners.
  - **Then:** Fuel, Orbs, menu, and key hints match layout spec.

---

## Success Criteria

- Full demo completable in **≤15 minutes** on first successful run.
- Player can name one Orb and one hazard type post-play.
- Checkpoint restart feels fair (no loss of Orbs; fuel refills at hub).
- Ending reads as reflection + hope + achievement after Earth ruins.
- Five design lenses pass informal 2-minute onboarding test (R23–R27).

---

## Scope Boundaries

**In v1 (15-min demo)**

- Linear: spaceship → 4 legs → 3 Orb hubs → Earth walk → cave ritual
- 5 hearts, fuel depletion fail, 3 Orb pickups, batteries + light fragments
- Menu (pauses), HUD, liquid glass UI
- Keyboard only (arrows + Space)
- Single player only

**Deferred for later**

- Gamepad / touch controls
- Voice acting
- Score leaderboards
- Multiple endings
- Multiplayer

**Outside identity**

- Realistic gore or shock imagery on Earth
- Orb combat mechanics
- Text-heavy climate lectures in gameplay

---

## Dependencies / Assumptions

- Narrative: `docs/narrative/story-and-ending.md`
- Character: `docs/narrative/character-bible.md`
- Mechanics: `docs/design/mechanics-and-challenges.md`
- Visual/UI: `docs/design/visual-and-ui-spec.md`
- Menu pauses gameplay during travel and on-foot.
- Orbs persist through checkpoint death; fuel refills to full at hub arrival.

---

## Resolved decisions log

| # | Question | Resolution |
|---|---|---|
| Q1 | Session length | **≤15 min demo** |
| Q2 | Fuel at zero mid-leg | **Fail** — restart at last stop |
| Q3 | Menu pauses hazards? | **Yes** — full pause |
| Q4 | Core loop | **Move → Discover → Collect/Light → Unlock** |
| Q5 | Verbs | Fly · Walk · Drift / Collect / Restore |
| Q6 | Narrative structure | **Linear** |
| Q7 | End emotion | Reflection, hope, achievement + **stronger care CTA** |
| Q8 | Platform | **Web** |
| Q9 | Title | **Echoes of Earth** |
| Q10 | Ending copy | **Stronger CTA** — see story-and-ending.md |
| Q11 | Earth ruins | **Light silhouettes** — fast read for demo |
| Q12 | Demo difficulty | **Forgiving** — wide gaps, slow hazards |
| Q13 | Movement feel | **Sky-like float** — gentle drift, momentum |
| Q14 | Light fragments | **Hubs + optional risk lanes** in travel |
| Q15 | Earth transition | **Automatic** — land, fade, walk |
| Q16 | Play again | **Subtle text link** only |
| Q17 | Visual palette | **Distinct per act** — ice → rust → silver → brown→green |

---

## Outstanding questions — resolve before build

| # | Question | Status |
|---|---|---|
| Q18 | Mission sender | **Earth signal** — see story-and-ending.md |
| Q19 | Final review pass | **Complete** |
| Q20 | Circular narrative | **Yes** — signal bookend at ending |
| Q21 | Orb ritual order | Water → Fire → Moon (sequential) |
| Q22 | Ship shape | **Rounded, minimal** |
| Q23 | Leg length | **30 sec each** |
| Q24 | Export spec | **`docs/BUILD_SPEC.md`** |

---

## Changelog from v1

| v1 (archived) | v2 (current) |
|---|---|
| Archivist from Meridian | Traveler on spaceship |
| Signal hunt + memory playback | Travel hazards + Orb collection |
| Wonder-only ending | Apocalyptic walk + rebirth ritual |
| No fail state | 5 hearts + checkpoints |
| Drift exploration | Arrow-key piloting |
| 9 memory scripts | 4 stops + Earth epilogue |

---

## Sources / Research

- User specification (2026-06-29): journey, Orbs, hazards, UI, audio, ending.
- Design lenses: onboarding, feedback, tension, progression, craft.
- References: Sky: Children of the Light, Monument Valley, Mario Galaxy.
