# Visual & UI Specification — Echoes of Earth

**Version:** 2.1  
**Date:** 2026-06-29

---

## Visual direction

**Style:** Low-poly 3D — minimal elegant shapes mixed with richer polygon detail on hero objects (Orbs, ship, sprout). Glow accents throughout. Fluid, elegant transitions.

**References:**

| Game | Take |
|---|---|
| **Sky: Children of the Light** | Soft light, glow, emotional scale, minimal UI |
| **Monument Valley** | Clean geometry, guided paths, impossible calm |
| **Mario Galaxy** | Planet hubs, gravity spaces, joyful motion |

---

## Color & atmosphere — per act (locked)

Palette shifts distinctly each act. Space canvas stays `#121212` throughout.

| Act | Location | Palette | Mood |
|---|---|---|---|
| **0** | Spaceship / deep space | Charcoal + soft star dots | Departure |
| **1** | Halley Comet | Ice blue, white, pale cyan | Fragile, water |
| **2** | Mars | Rust, amber, heat shimmer | Harsh warmth |
| **3** | Moon | Silver-grey, earthshine, pale green | Quiet light |
| **4** | Earth surface | Brown, dust, ash — **light silhouettes** only | Weight, not horror |
| **5** | Cave / sprout | `#121212` → green-gold bloom | Rebirth |

**Earth ruins (locked):** Burned forest **silhouettes** — simple shapes, mostly dust. No dense rubble props. ~90 sec walk path.

**Movement visual (locked):** Sky-like float — soft trails on ship, gentle camera lag, glow on drift.

**Ship (locked):** **Rounded, minimal** silhouette — soft capsule/bell shape, Sky-inspired. No angular or military forms.

**Polygon budget philosophy:** Simple shapes for rocks/debris; higher detail for Orbs, ship, sprout, glow volumes.

---

## Glow language

- **Collectibles:** Batteries = soft cyan pulse; Orbs = unique color per type
- **Hazards:** Black holes = dark core + violet ring; solar flares = amber edge
- **Guide light (Earth):** Floating orb, slow vertical bob, warm white-green
- **UI:** Liquid glass panels — faint inner glow, no harsh borders

---

## Camera

- **Always center** the player character or spaceship on screen.
- Smooth follow lerp — no snappy camera unless hit feedback.
- Slight zoom-out on travel legs for hazard readability.

---

---

## Start screen

**Canonical reference:** `docs/visual/starting screen.png`

| Element | Spec |
|---|---|
| Background | `#121212` solid |
| Title | `ECHOES OF` / `EARTH®` — centered, white sans-serif |
| CTA | Grey pill `START` button — not liquid glass (title screen only) |
| Footer | `Built by Haran & Shreya 2026 – V1` |
| Input | Click, Enter, or Space → fade to gameplay |

In-game HUD (after START) keeps liquid glass style from §UI component style below.

---

```
┌─────────────────────────────────────────────┐
│ [Fuel ████░░]              [○ ○ ○ ○] Orbs │
│                                             │
│                                             │
│              ◆ Player / Ship              │
│                  (centered)                 │
│                                             │
│                                             │
│ [Menu]                      [↑←↓→] hints   │
└─────────────────────────────────────────────┘
```

| Zone | Content |
|---|---|
| **Top left** | Fuel gauge — drains during travel; refills on battery pickup |
| **Top right** | Collected Orbs — **ghost placeholders** until collected |
| **Bottom left** | **Menu** button — also bound to Space |
| **Bottom right** | Keyboard navigation visual cues (↑ ↓ ← →) |
| **Hearts** | Near top (adjacent fuel or center-top) — 5 hearts |

---

## UI component style — Liquid glass

| Property | Value |
|---|---|
| **Shape** | Pill — corner radius max (fully rounded caps) |
| **Background** | `#DBDBDB` at **70% opacity** |
| **Effect** | Background blur (frosted glass) — content behind visible |
| **Text / icons** | `#FFFFFF` |
| **Border** | None or 1px white at 10% opacity (optional) |

Applies to: Menu button, menu panels, optional heart/fuel frames.

---

## Menu (Space key)

**Sections:**

1. **Instructions** — arrows move; Space menu; collect fuel and Orbs
2. **Current mission** — e.g. "Reach Mars — collect Fire Stone"
3. **Goals** — checklist: Orb for this stop, batteries recommended, next leg name

Menu does not break liquid glass style. Keep copy short.

---

## Transitions

| Transition | Treatment |
|---|---|
| Hub → travel leg | Ship accelerates; stars streak subtly; fade HUD pulse |
| Travel → hub | Decelerate; planet fills frame; soft landing particles |
| Orbit → Earth walk | Atmosphere fade; brown tint; footstep dust particles |
| Cave ritual | Orbs lift from UI slots; orbit sprout; color grade shift |

Target: **fluid, no hard cuts** except first load.

---

## Audio direction

| Layer | Direction |
|---|---|
| **Overall** | Ethereal space vibes; minimal **dubtechno** undertone (subtle kick, long reverb tails) |
| **Accents** | **32-bit** style chiptune touches on collect, heart loss, menu open |
| **Travel** | Low pulse synced to movement; leg-specific motif |
| **Locations** | Each stop has its own minimal loop — Halley icy, Mars warm, Moon sparse, Earth hollow |

**Key SFX:**

- Orb collected — bright chime + bit-crush sparkle
- Battery collected — soft click + fuel rise tone
- Heart lost — muted thud + heart icon crack
- Sprout growth — rising pad + water/fire/light layers per Orb

---

## Accessibility (v1 targets)

- Colorblind: Orb shapes differ — not color-only (Waterstone = droplet facet, Fire = spike, Moon = crescent core)
- Flare hazards: audio telegraph before visual
- Menu readable at 1080p minimum; text `#FFFFFF` on glass

---

## Resolved (visual)

- Ship: **rounded, minimal** (locked)
- Earth ruins: **light silhouettes** (locked)
- Hearts: grouped top-center near fuel
