# Chancellor's Walk

*An Unofficial 3D Campus Simulator of UNC Wilmington*

**Live site:** https://uncw.austinmirando.com

Explore the University of North Carolina Wilmington in your browser—from the Clock Tower and Chancellor's Walk to Randall Library, Fisher University Union, Hoggard Hall, Alderman Hall, and Trask Coliseum—bathed in warm coastal Carolina golden-hour light.

> **Note:** This is an **unofficial** project and is not affiliated with or endorsed by the University of North Carolina Wilmington. No official UNCW seal is used.

---

## Features

- **Real UNCW Footprint & Terrain:** Built from OpenStreetMap footprints, paths, and land cover (`800 m` radius centered at `34.226722, -77.871966`) with Copernicus DEM GLO-90 elevation.
- **6 Priority Landmarks:**
  1. Clock Tower & Campus Commons
  2. William Madison Randall Library
  3. Fisher University Union & Amphitheater
  4. Hoggard Hall
  5. Alderman Hall
  6. Trask Coliseum
- **Interactive Spirit Rock:** Walk or skate up to the Spirit Rock along Chancellor's Walk (`E` or tap within `5.5 m`) to paint it with preset or custom hex colors and stenciled text (saved locally in `localStorage`).
- **Longboarding:** Press `B` to hop on your longboard (~`12 m/s` cruise, carving lean, `Shift` kick-push to ~`15.5 m/s`, `Space` hop/ollie).
- **Character Customization:** Stylized low-poly student with backpack and customizable skin, hair, hoodie/tee, pants, and longboard deck (`localStorage`).
- **Time of Day & Settings:** Defaults to 4:45 PM Carolina golden hour, with a Time of Day slider (**Dawn**, **Midday**, **Golden Hour**, **Dusk**, **Night**) and optional live cycle.
- **Navigation & Audio:** Live landmark flyover title screen, corner minimap, place-name banners, `M` full-campus map with click-to-fast-travel, optional procedural Web Audio (breeze, footsteps, longboard roll), and desktop + mobile touch support.

---

## Controls

| Action | Desktop |
| :--- | :--- |
| Look | Click view (pointer lock) + Mouse |
| Move | `W` `A` `S` `D` or Arrow keys |
| Sprint / Kick-push | `Shift` |
| Jump / Ollie | `Space` |
| Toggle Longboard | `B` |
| Paint Spirit Rock | `E` (within `5.5 m`) |
| Full-Campus Map | `M` (click to fast-travel) |

Touch controls (virtual joystick, drag-to-look, and action buttons) are available on mobile devices.

---

## Running Locally

No build step or npm dependencies are required to run locally—just Python 3 and a modern browser:

```sh
python tools/serve.py 5390
```

Then open `http://127.0.0.1:5390/` in your browser.

To build the static production bundle (`dist/`) and run the headless Chrome boot & WebGL checks:

```sh
npm install
npm run build
npm run check:dev
npm run check
```

To re-fetch the UNCW OpenStreetMap & elevation data into `data/uncw.json`:

```sh
python tools/fetch_campus.py --name uncw --center 34.226722,-77.871966 --radius 800
```

---

## License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

---

## Credits & Attribution

- **Original Simulator & Toolkit:** Built with **Campus Toolkit** from **https://stanfordsimulator.com/** and **https://stanfordsimulator.com/toolkit** (MIT License). All core rendering, terrain, chunked building, and character techniques originate from Stanford Simulator.
- **Map Data:** `© OpenStreetMap contributors`, available under the Open Database License (ODbL): https://www.openstreetmap.org/copyright.
- **Elevation Data:** Open-Meteo Elevation API (https://open-meteo.com, CC BY 4.0), based on Copernicus DEM GLO-90 (`© DLR e.V. / © Airbus Defence and Space GmbH`, provided under COPERNICUS by the European Union and ESA).
- **3D Engine:** Three.js (MIT License).
