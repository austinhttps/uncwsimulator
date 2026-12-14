# Chancellor's Walk — Design Specification

**Title & Identity:** Chancellor's Walk — *An Unofficial 3D Campus Simulator of UNC Wilmington*  
**Origin & Bounds:** `34.226722, -77.871966` (Chancellor's Walk & Clock Tower), `800 m` radius (~1.6 km across)  
**Coordinates:** Local metres (`+x` east, `+z` south, `y` up, origin `(0, 0)` at `34.226722, -77.871966`).

---

## 1. Art Direction & Lighting

- **Mood:** Warm coastal Carolina late-afternoon.
- **Default Time of Day:** **4:45 PM Golden Hour** (fixed by default).
- **Time of Day Controls (Settings):**
  - Time-of-day slider with presets: **Dawn**, **Midday**, **Golden Hour** (default), **Dusk**, **Night**.
  - Optional live day/night cycle toggle in Settings.
- **Sky & Atmosphere:** Two-tone directional lighting (warm sun tint in lit regions, cool coastal shadow multiplier in shade) paired with a gradient sky dome and distance/height fog blending toward the horizon.

---

## 2. Locked Color Palette

### Architectural
| Element | Hex |
| :--- | :--- |
| Georgian red brick | `#9e4b3a` |
| Warm cream / white columns & trim | `#f3ece1` |
| Base course | `#7d5347` |
| Coastal slate / standing-seam roofs | `#4d5962`, `#5d6870` |
| Dark coastal glass | `#3c4e59` |

### Ground & Foliage
| Element | Hex |
| :--- | :--- |
| Sandy concrete | `#dfd7c8` |
| Asphalt road | `#6e7275` |
| Carolina grass | `#6f994e` |
| Pine woods | `#4f6f46` |
| Pond water | `#4f8791` |
| Live Oak canopy | `#4f7344`, `#5d824b`, `#43653d` |
| Longleaf Pine canopy | `#3b5c3e` |
| Tree bark | `#6d5a4b` |

### School & UI Accents
| Element | Hex |
| :--- | :--- |
| UNCW Teal | `#006666` |
| Seahawk Gold | `#d4a22a` |
| Coastal Navy | `#0f2e47` |
| Chalk White | `#f3efe6` |

---

## 3. Priority Landmarks & Interactive Focal Prop

The 6 priority landmarks (in build order) plus the interactive Spirit Rock focal prop, resolved against `uncw/data/uncw.json` (371 buildings, 652 paths, 92 areas, 0 OSM trees; terrain grid `48×48`, `x0=-800.0`, `z0=-800.0`, `dx=34.044`, `dz=34.043`, `h ∈ [-4.2, 13.8] m`):

| # | Landmark / Prop | OSM ID | Local `(x, z)` Centroid | BBox `(x, z)` & Height / Notes |
| :-: | :--- | :--- | :--- | :--- |
| 1 | Clock Tower & Campus Commons | `Campus Commons` (OSM area; no tower building in OSM) | `(-122.6, -62.9)` | BBox `(-156.4..-67.8, -98.3..-31.9)`; custom Clock Tower & commons plaza |
| 2 | William Madison Randall Library | `w309001930` | `(-208.1, -115.1)` | `h = 19 m`, BBox `(-273.3..-140.0, -173.0..-55.1)`, 20 pts |
| 3 | Fisher University Union & Amphitheater | `w309002872` (Union), `w309002870` (Student Center), `Amphitheatre` (area) | Union `(-149.5, 145.9)` · Center `(-193.2, 82.1)` · Amphitheatre `(-147.4, 16.3)` | Union `h = 19 m`, BBox `(-172.9..-86.7, 74.8..172.7)`, 27 pts; Center `h = 18.9 m`, BBox `(-237.0..-150.4, 45.6..137.9)`, 34 pts |
| 4 | Hoggard Hall | `w309002601` | `(-409.5, 84.6)` | `h = 17.2 m`, BBox `(-443.2..-360.8, 42.0..122.0)`, 32 pts |
| 5 | Alderman Hall | `w309002322` | `(-459.1, -23.2)` | `h = 15.6 m`, BBox `(-495.3..-434.4, -45.5..9.7)`, 17 pts |
| 6 | Trask Coliseum | `w965900458` | `(-591.6, 202.3)` | `h = 19 m`, BBox `(-634.1..-535.8, 144.0..248.6)`, 34 pts |
| + | Spirit Rock | *(custom prop)* | `~(-152.9, -38.9)` (Chancellor's Walk) | Along Chancellor's Walk spine `(-374.6, -62.6) -> (81.8, 55.6)` at SW edge of Campus Commons, between Commons `(-122.6, -62.9)` and Amphitheatre `(-147.4, 16.3)` / Fisher Student Center `(-193.2, 82.1)` (near Leutze Lake `(-78.8, -2.3)`) |

---

## 4. Player Mechanics

### Longboarding
- **Toggle:** `B` key (or mobile action button) mounts/dismounts the longboard.
- **Cruise & Physics:** ~`12 m/s` cruise speed with smooth coasting deceleration and carving lean into turns.
- **Kick-Push:** `Shift` boosts speed to ~`15.5 m/s`.
- **Hop / Ollie:** `Space` performs a hop/ollie.
- **Camera:** Dynamic third-person follow camera that responds to speed and carving.

### Interactive Spirit Rock
- **Location:** Along Chancellor's Walk near the Clock Tower / Fisher University Union.
- **Interaction:** `E` key (or tap prompt) when within `5.5 m`.
- **Customization:** Color presets + custom hex color picker + short stenciled text, persisted in `localStorage`.

---

## 5. Character & Customization

- **Model:** Stylized low-poly articulated student character with backpack and longboard prop.
- **Customization (`localStorage`):**
  - Skin tone
  - Hair style / color
  - Hoodie / tee color
  - Pants color
  - Longboard deck design / color

---

## 6. UI, Navigation & Audio

- **Visual Style:** Deep coastal teal translucent glass panels (`rgba(10, 46, 52, 0.82)`), warm off-white `DM Sans` typography with clear opacity hierarchy, and Seahawk Gold (`#d4a22a`) accents.
- **Title Screen:** Live landmark flyover behind the title overlay.
- **HUD & Navigation:**
  - Corner minimap showing player position/heading and nearby landmarks.
  - Place-name banners when entering landmark zones.
  - `M` full-campus map overlay with click-to-fast-travel to key campus locations.
- **Audio:** Optional procedural Web Audio synthesizer (coastal breeze, footsteps on concrete/grass, longboard wheel roll).
- **Devices & Controls:**
  - Desktop: Pointer lock mouse look, `WASD`/Arrows move, `Shift` run/kick-push, `Space` jump/ollie, `B` longboard, `E` Spirit Rock, `M` full map.
  - Mobile: Touch controls (virtual joystick, look drag, action buttons) with responsive portrait FOV (`55° -> 75°`).

---

## 7. Performance Budgets & Quality Gates

- **Frame Time:** ~`10 ms/frame` at `dpr 2` on spawn view.
- **Landmarks:** `<= 20,000` triangles and `<= 3` draw calls per landmark (merged geometry, shared materials).
- **Generic Buildings:** `1` draw call per `250 m` chunk; no per-building draw calls or per-object `ShaderMaterial`.
- **Trees:** Instanced rendering (`1` draw call per prototype per `250 m` cell).
- **WebGL Health:** `glError === 0`.

---

## 8. Credits & Legal

- **Original Simulator & Toolkit:** Explicitly built on **https://stanfordsimulator.com/** and **https://stanfordsimulator.com/toolkit** (MIT License) for the original simulator code and rendering/world-building techniques.
- **Map Data:** `© OpenStreetMap contributors` under the Open Database License (ODbL, https://www.openstreetmap.org/copyright).
- **Elevation Data:** Open-Meteo Elevation API (https://open-meteo.com, CC BY 4.0) / Copernicus DEM GLO-90 (`© DLR e.V. / © Airbus Defence and Space GmbH`, provided under COPERNICUS by the European Union and ESA).
- **Unofficial Status:** **Chancellor's Walk** is an unofficial fan/student-style campus simulator of the University of North Carolina Wilmington. No official UNCW seal or trademarked institutional branding is used.
