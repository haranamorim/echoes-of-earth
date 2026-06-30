# Character Bible — The Traveler

**Working title:** Echoes of Earth  
**Version:** 2.1  
**Date:** 2026-06-29

---

## Summary

The player is **The Traveler** — a genderless human who has lived alone aboard a small spaceship, far from Earth. They receive a mission to return home carrying four elemental **Orbs** that can help Earth breathe again. The Traveler is not a soldier or archivist; they are a caretaker on the last journey home.

---

## Identity

| Field | Detail |
|---|---|
| **Role** | Lone pilot and bearer of the Orbs |
| **Gender** | Genderless — silhouette and design avoid gender cues |
| **Home** | A personal spaceship (the starting space and hub between legs) |
| **Origin** | Human; left Earth long ago — exact timeline unspecified |
| **Voice** | Silent protagonist; mission text is diegetic UI, not narration |
| **Appearance** | Low-poly humanoid; soft glow at edges; minimal facial detail |

---

## Backstory

Earth fell quiet — until a **signal** returned. Faint, repeating, still broadcasting from the planet. The Traveler does not need a long history in v1 — only enough to ground the mission:

- They have lived in space long enough that Earth is memory, not daily life.
- An **Earth signal** reaches the ship: not a person, not an army — a call still alive on the planet. Task: **return with what Earth needs to begin again**.
- The four Orbs are not weapons. They are **elements of renewal**: water, fire, light/growth, and the act of bringing them together on Earth.

The player learns the mission at the start through the **menu / mission screen** and the HUD signal indicator — not through a cutscene lecture.

---

## Motivation

**External:** Answer the Earth signal; collect the Orbs; gather fuel; survive the journey; restore life on Earth.  
**Internal:** *Earth is still calling — what is it trying to say?*

---

## Personality

- **Determined, not reckless** — the 5-heart system punishes carelessness, not curiosity
- **Quiet** — no quips; emotion shown through movement and pauses on Earth
- **Hopeful under grief** — the Earth landing is heavy; the cave ending turns toward rebirth

---

## Character arc (full game)

```mermaid
flowchart LR
    A[Mission given] --> B[First element — water]
    B --> C[Heat and courage — fire]
    C --> D[Light and healing — moon]
    D --> E[Witness what's left]
    E --> F[Plant the future]
```

| Stage | Traveler state | Shift |
|---|---|---|
| **Spaceship** | Focused | Earth signal received — mission accepted |
| **Halley / Mars / Moon** | Tested by hazards | Learns each leg costs fuel and care |
| **Earth orbit** | Tense | Last navigation — debris field |
| **Earth surface** | Grief, then resolve | Sees destruction; follows the light |
| **Cave** | Witness + achievement | Restore Orbs; rebirth begins |
| **Ending** | Reflection, hope, achievement | Open question to the player |

**Arc in one sentence:** A lone human crosses the solar system to bring elements home — and discovers that returning is not the end, but the first act of care.

---

## Relationship to the player

The player **is** the Traveler. Camera stays **centered on the character or ship** at all times. Character is revealed through:

1. **Piloting** — steering through hazards
2. **Collection** — reaching Orbs and fuel cells
3. **Walking on Earth** — slow, following the glow
4. **Final ritual** — placing Orbs at the sprout

No fourth-wall narrator at the end — only reflective on-screen text (see `docs/narrative/story-and-ending.md`).

---

## What the Traveler is not

- Not a combat hero
- Not an omniscient guide
- Not responsible for Earth's past — but responsible for what happens next
- Not voiced in v1 (optional soft breath SFX only)

---

## Open questions

- Should the Earth signal appear again at the ending (bookend — same pulse as start)? **Yes — locked.** HUD: `Earth signal — answered`.
- Should the Traveler have a ship name visible on the hull?
