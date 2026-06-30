# Mechanics & Challenges — Echoes of Earth

**Version:** 2.1  
**Date:** 2026-06-29

---

## Core loop

```
Move → Discover → Collect/Light → Unlock (Reward)
```

Applied at every scale:

| Phase | Move | Discover | Collect/Light | Unlock (Reward) |
|---|---|---|---|---|
| **Travel leg** | Fly / drift ship | Spot gaps, avoid hazards | — | Arrive at next stop |
| **Hub** | Fly or walk hub | Follow glow to pickups | Orb + batteries + light fragments | Departure gate opens |
| **Earth** | Walk | Follow floating light | — | Cave entrance |
| **Cave** | Walk to sprout | Approach dim plant | Restore Orbs | Ending + achievement |

**Full session arc:**

```
Mission → [loop × 4 stops] → Earth walk → Restore ritual → Ending
```

---

## Three verbs

| Verb | Modes | Player action |
|---|---|---|
| **Fly · Walk · Drift** | Ship travel, hub, Earth | Arrow keys; drift = low-thrust float between inputs |
| **Collect** | Hubs, travel (fragments) | Touch or hold on Orbs, batteries, light fragments |
| **Restore** | Cave only | Place all Orbs on sprout; triggers rebirth animation |

Movement must feel **fluid, short, engaging, delightful** — **Sky-like float**: gentle drift, light momentum, dreamy rather than arcade-tight.

| Mode | Feel |
|---|---|
| **Fly** | Standard thrust in hazard zones — still soft, not snappy |
| **Drift** | Low-thrust float between inputs; ship coasts slightly |
| **Walk** | Slow, grounded; Earth walk ~70% of ship speed |

**Demo difficulty: forgiving** — wide hazard gaps, slow projectile/beam speed, generous black hole pull radius. Most players finish in ≤15 min on first or second try.

---

## Session pacing — 15-minute demo budget

| Segment | Target time |
|---|---|
| Mission + tutorial movement | 1 min |
| Leg 1 (asteroids) + Halley hub | ~2.5 min |
| Leg 2 (black holes) + Mars hub | ~2.5 min |
| Leg 3 (solar flares) + Moon hub | ~2.5 min |
| Leg 4 (debris) + Earth landing | ~1.5 min |
| Earth walk + cave ritual + ending | ~3 min |
| **Total** | **≤15 min** |

**Travel leg duration (locked):** **30 seconds each** — tune corridor length and hazard speed to match.

**Pacing rules for demo:**

- Hubs are **1 screen** wide — Orb visible from landing
- Travel legs are **short corridors** — not endless runners
- **3 batteries required** per hub minimum; 1–2 optional fragments
- Earth walk is **one path** — no branching, ~90 seconds
- Fail restart costs ~30–60 sec — tune legs so recovery is quick

---

## Controls

| Input | Action |
|---|---|
| **↑ ↓ ← →** | Move player character **or** spaceship (all directions) — context-dependent |
| **Space** | Open / close **menu** (instructions, current mission, goals) |

**Rules:**

- R1. Same arrow mapping in ship and on-foot modes.
- R2. Menu **pauses** gameplay (full pause — locked).
- R3. Bottom-right UI shows arrow key hints at all times (self-explanatory onboarding).

---

## Camera

- Player / ship **always screen-centered**; world scrolls around them.
- Travel legs: ship centered.
- Location hubs: ship or character centered (auto-switch on landing).
- Earth walk: character centered, glow leads upward on screen.

---

## Health system — 5 Hearts

| Rule | Detail |
|---|---|
| **Max hits** | 5 collisions with hazards per "life pool" |
| **On 6th hit** | Restart from **last completed stop** (checkpoint) |
| **Fuel empty mid-leg** | Same restart as 6th hit — checkpoint at last stop |
| **Hearts UI** | Top area or near fuel — 5 heart icons, ghost when lost |
| **Between legs** | Hearts **restore to full** when arriving at a new stop (checkpoint) |
| **Earth walk** | No heart damage from scenery — only travel legs use hearts |

**Checkpoint map:**

| Checkpoint | Restart here if failed on… |
|---|---|
| Spaceship | Leg 1 (asteroid belt) |
| Halley Comet | Leg 2 (black holes) |
| Mars | Leg 3 (solar flares) |
| Moon | Leg 4 (orbital debris) |
| Earth orbit | Earth walk (retry landing only) |

---

## Fuel system

| Rule | Detail |
|---|---|
| **Display** | Top-left fuel gauge |
| **Drain** | Fuel drains **during travel** between stops (A→B, B→C, etc.) |
| **Refuel** | Collect **battery cells** at each location hub |
| **Fail state** | Fuel at **0%** mid-leg → immediate checkpoint restart (same as 6th heart) |
| **Warning** | Fuel gauge pulses at 20%; soft low-fuel tone |
| **Capacity** | Fixed tank; each leg tuned for **≤15 min demo** — collecting required batteries at hub is sufficient |

**Per-leg tuning (15-min demo targets):**

| Leg | Duration target | Required batteries at hub |
|---|---|---|
| Ship → Halley | **30 sec** | 3 (tutorial — on ship or at Halley) |
| Halley → Mars | **30 sec** | 3 at Halley |
| Mars → Moon | **30 sec** | 3 at Mars |
| Moon → Earth | **30 sec** | 3 at Moon |

Batteries and **light fragments** share fuel value — fragments are smaller glow pickups (optional bonus fuel). Required path always has enough cells to complete the leg.

---

## Light fragments

Small floating glow pickups — visual cousins of batteries.

| Property | Detail |
|---|---|
| **Purpose** | Teach collect/light loop; optional fuel top-up |
| **Where** | Hubs (along path) **and** optional risk lanes in travel legs |
| **Value** | Fraction of one battery cell |
| **Demo scope** | 2–3 per hub; 1–2 per travel risk lane |
| **Visual** | Soft white-gold motes; chime on collect |

---

## Orbs collection

| Orb | Location | Pickup behavior |
|---|---|---|
| Waterstone | Halley Comet | Reach core chamber; interact or touch |
| Fire Stone | Mars | Same |
| Moonstone | Moon | Same |
| Earth ritual | Cave | All three Orbs auto-offer in UI; player confirms placement |

**UI:** Top-right shows 4 ghost slots → fill as collected. Earth slot is "ritual complete" not a fourth pickup.

---

## Travel challenges (between stops)

### Leg 1 — Spaceship → Halley Comet | Asteroid belt

| Field | Spec |
|---|---|
| **Hazard** | Slow-moving meteors / asteroids |
| **Player goal** | Dodge — do not let ship collide |
| **Feel** | Dense but readable gaps; Mario Galaxy–like spatial clarity |
| **Visual** | Grey-brown rocks, subtle rotation, no motion blur |
| **Audio** | Low rumble on near-miss; soft impact on hit |

### Leg 2 — Halley → Mars | Black holes

| Field | Spec |
|---|---|
| **Hazard** | Black hole wells that **pull** ship toward gravity |
| **Player goal** | Navigate A→B without being sucked in |
| **Feel** | Curved drift — player fights pull with arrows (Mario Galaxy orbit reference) |
| **Visual** | Dark sphere, accretion ring glow, pull shown as particle streams |
| **Fail** | Entering event horizon radius = 1 heart + respawn at leg start OR knockback — recommend **heart + knockback** |

### Leg 3 — Mars → Moon | Solar flares

| Field | Spec |
|---|---|
| **Hazard** | Fire beams / solar bursts crossing the lane |
| **Player goal** | Dodge bursts; timing + positioning |
| **Feel** | Telegraph 1–2 sec before beam fires (onboarding fairness) |
| **Visual** | Amber-white beams, heat distortion shader (light) |
| **Audio** | Rising whine before burst; 32-bit accent on pass |

### Leg 4 — Moon → Earth | Orbital debris

| Field | Spec |
|---|---|
| **Hazard** | Satellites, trash, toxic fragments in chaotic orbits |
| **Player goal** | Land on Earth with minimal hits (cosmetic praise only — "Gentle landing") |
| **Feel** | Busiest leg; short corridor for demo pacing |
| **Visual** | Dead satellites, broken panels, brown toxic smog tint near atmosphere |
| **Transition** | Crossing atmosphere line → fade to on-foot |

---

## Hub gameplay (at each stop)

Between travel legs, player explores a **small hub**:

1. Land ship
2. Collect batteries (fuel for next leg)
3. Find and collect the Orb
4. Optional: one environmental story prop
5. Enter next leg gate / launch corridor

Hub size: **1 screen** for 15-min demo — Orb discoverable within 10 seconds of landing.

**Per-hub loop (repeat × 3):**

1. Land → **Move** into hub
2. **Discover** Orb glow + battery cells
3. **Collect** required fuel + Orb
4. **Unlock** — departure gate opens with reward animation

---

## Win and fail states

| State | Condition |
|---|---|
| **Win** | All 3 Orbs restored at sprout; ending plays |
| **Fail** | 6th hazard hit on a travel leg |
| **Fail** | Fuel reaches 0% mid-leg |
| **On fail** | Restart at last completed stop; Orbs retained; hearts full; fuel full |

Earth walk and cave have **no fail state** — contemplative only.

---

## Earth on-foot (no hearts)

| Mechanic | Spec |
|---|---|
| **Movement** | Arrows; slower than ship |
| **Guide** | Floating glow path — player follows |
| **Obstacles** | None that damage — rubble blocks path only |
| **Interaction** | Auto at cave sprout for Orb ritual |

---

## Five design lenses — mechanics mapping

| Lens | How mechanics deliver |
|---|---|
| **Onboarding** | Arrow hints bottom-right; first leg shorter; flares telegraphed |
| **Feedback** | Hit flash, heart loss sound, fuel drain visible, Orb pickup chime |
| **Tension** | Pull of black holes, flare telegraph, debris density |
| **Progression** | New hazard type each leg; Orbs fill UI; Earth palette shift |
| **Craft** | Distinct leg identity, smooth transitions, glow on collectibles |

---

## References (visual)

| Reference | Borrow |
|---|---|
| **Sky** | Soft movement feel, glow collectibles, emotional landing |
| **Monument Valley** | Impossible calm geometry on hubs; guided path on Earth |
| **Mario Galaxy** | Gravity pull near black holes; planet-like hubs |
| **Moodboard** | `docs/visual/` — see `docs/visual/README.md` |

---

## Resolved (v2.1)

- Fuel zero = checkpoint restart (locked)
- Menu = full pause (locked)
- Leg 4 landing = cosmetic praise only (locked)
- Session = ≤15 min demo (locked)

- Ship vs on-foot transition: **automatic** on Earth landing (locked)
