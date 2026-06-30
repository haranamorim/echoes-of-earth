# Visual Inspiration — Moodboard Index

**Folder:** `docs/visual/`  
**Purpose:** Reference images for art direction, asset design, and build AI context.  
**Use with:** `docs/BUILD_SPEC.md` §10 (Visual specification)

---

## How builders should use this folder

1. **Do not copy assets literally** — use as mood, palette, and silhouette guides.
2. **Prefer Gemini concept art** for character, ship, and per-location tone.
3. **Use reference games** (Sky, Monument Valley) for movement feel and composition.
4. **Orb designs** — combine Zelda spiritual stone structure with game's elemental colors.

---

## Asset catalog

| File | Type | Use for |
|---|---|---|
| **`starting screen.png`** | **Start screen (canonical)** | Title layout, START button, typography, credits footer — **entry point UI** |
| `logo.svg` | Vector wordmark | Alternate title asset; white logotype on dark |
| `Sky_video_game.jpg` | Reference | Soft glow, clouds, light-as-guide, emotional scale, cape/drift feel |
| `monument-valley-bp09k.jpg` | Reference | Minimal geometry, calm palette, centered character, guided paths |
| `Gemini_Generated_Image_xli84vxli84vxli8 1.png` | **Concept — Halley** | Traveler on comet rock; icy tail; purple/pink/blue aurora; **Waterstone stop** |
| `Gemini_Generated_Image_rb8bs5rb8bs5rb8b 1.png` | **Concept — All stops** | Four labeled bodies: Halley's Comet, Mars, Moon, Earth — **planet icons / map UI** |
| `Gemini_Generated_Image_24ag2s24ag2s24ag 1.png` | **Concept — Mars** | Warm peach/orange dust; glass helmet; ruins; contemplative pose — **Mars hub** |
| `Gemini_Generated_Image_x7vggex7vggex7vg 1.png` | **Concept — Mars** | White rounded astronaut; orange mesas; minimal silhouette — **Traveler on Mars** |
| `Gemini_Generated_Image_p5gxepp5gxepp5gx 1.png` | **Concept — Space** | Rounded white traveler on floating rock; colorful nebula — **ship / drift / deep space** |
| `Gemini_Generated_Image_byydoqbyydoqbyyd 1.png` | **Concept — Moon** | Flat minimal astronaut; grey craters; Earth visible — **Moon hub** |
| `images-3.jpg` | **Orb reference** | Green glowing sphere in gold spiral frame — **Moonstone shape language** |
| `images-4.jpg` | **Orb reference** | Three spiritual stones (green/red/blue) — **all three Orb designs** |
| `images-4 1.png` | Orb reference (alt) | Same family as images-4 |
| `f032bc59….avif` | Reference | Additional mood (inspect if needed) |

---

## Mapped to game acts

| Act | Location | Primary references | Palette |
|---|---|---|---|
| 0 | Spaceship / deep space | `p5gxepp5gxepp5gx`, `byydoqbyydoqbyyd` | Charcoal, purple-teal nebula, star dots |
| 1 | Halley Comet | `xli84vxli84vxli8`, `rb8bs5…` (comet panel) | Ice blue, white tail, cyan glow |
| 2 | Mars | `24ag2s24ag2s24ag`, `x7vggex7vggex7vg`, `rb8bs5…` (Mars panel) | Rust, peach, amber, warm haze |
| 3 | Moon | `byydoqbyydoqbyyd`, `rb8bs5…` (Moon panel) | Silver-grey, flat craters, earthshine |
| 4 | Earth surface | `rb8bs5…` (Earth panel) — then **desaturate to brown** for ruins walk | Blue-green Earth → brown dust walk |
| 5 | Cave / sprout | Sky glow + `images-3` green orb bloom | `#121212` → green-gold |

---

## Character & ship direction (from references)

**Traveler (locked):**
- Genderless, rounded white suit or soft body
- Large circular helmet, dark visor OR soft glow face (pick one style — **recommend dark visor** for consistency)
- Small scale vs environment (Sky / Monument Valley)
- Contemplative poses on hubs — not action hero

**Ship (locked: rounded, minimal):**
- Soft capsule / bell — not fighter angular
- Reference: rounded traveler silhouettes in Gemini space concepts
- Soft engine glow trail when drifting

---

## Orb visual language (from references)

Use **Zelda spiritual stone** structure (`images-4.jpg`) with elemental colors:

| Orb | Gem color | Frame | Shape cue |
|---|---|---|---|
| **Waterstone** | Bright blue, watery facets | Silver / pale gold | Triple-cluster or droplet (blue stone) |
| **Fire Stone** | Deep red / pink crystal | Dark gold / bronze | Diamond / shield shape (red stone) |
| **Moonstone** | Luminous green | Gold spiral | Sphere in spiral frame (`images-3.jpg`) |

Orbs should **glow emissive**, slowly rotate, bob on pickup.

---

## UI & composition notes

| Reference | Apply to |
|---|---|
| Sky — light beam on mountain | Guide light on Earth walk; signal pulse on HUD |
| Sky — particles on grass | Light fragments in hubs |
| Monument Valley — centered figure | Always center ship/traveler on screen |
| Monument Valley — ripples / dots | Subtle floor feedback on hubs |
| `rb8bs5…` four-planet sheet | Constellation map / top-right orb journey UI |

---

## Start screen (canonical reference)

**File:** `starting screen.png`

Implement as **Scene 0** before gameplay. Match layout:

```
┌─────────────────────────────┐
│                             │
│        ECHOES OF            │  ← smaller, medium weight, white
│         EARTH®              │  ← large, bold, white
│                             │
│        ┌─────────┐          │
│        │  START  │          │  ← pill button, grey fill, white text
│        └─────────┘          │
│                             │
│                             │
│  Built by Haran & Shreya    │  ← footer, small, muted grey
│         2026 – V1           │
└─────────────────────────────┘
```

| Element | Spec |
|---|---|
| **Background** | Solid dark charcoal — `#121212` (or `#1A1A1A` per reference) |
| **Title** | Two lines, centered; geometric sans-serif; all caps |
| **START button** | Pill shape; grey `#8E8E8E`–`#9E9E9E`; white "START" label |
| **Interaction** | Click START or press **Enter** / **Space** → begin game |
| **Footer** | `Built by Haran & Shreya 2026 – V1` — bottom center, `#666666` |
| **Audio** | Optional: soft space pad fades in on load; subtle chime on START |

**Note:** In-game HUD uses liquid glass (`#DBDBDB` 70%). Start screen uses **solid grey pill** per reference — keep title screen as designed.

**Flow:** Start screen → fade → Spaceship hub (Earth signal HUD appears).

---

## What to avoid (even if in references)

- N64 low-poly **chunkiness** for environment — use smoother low-poly (Sky-like)
- Zelda frames copied 1:1 — adapt shape language only
- Busy nebula in travel legs — keep `#121212` readable for hazards
- Heavy Mars ruins in final Earth walk — **light silhouettes only** (spec overrides Gemini Mars ruin density)

---

## Adding new references

When adding files to this folder:
1. Use descriptive names: `concept-mars-hub.png`, `ref-sky-clouds.jpg`
2. Update this README with one-line purpose
3. Tag which act/element it supports
