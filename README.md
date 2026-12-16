# Foil Folding Wing — 3D Engineering Inspector

Interactive 3D engineering inspector for the **Foil Folding Wing** wind-tunnel test model: two parallel SG90 servos fanning aluminium-foil wings open (`90°`) and closed (`0°`) on an aerodynamic superellipse fuselage.

🔗 **Live website:** https://veera6767.github.io/fish-wing-3d/

> **Design-Stage Notice:** All CAD dimensions, aerodynamic loads, wind-tunnel blockage values, and BOM costs are **design estimates only**. Nothing has been printed, built, or tested yet.

## About the Project
Inspired by flying-fish-style drones whose wings fold for compact stowage and fan open for flight, this wind-tunnel test model uses a lofted two-half PLA/PETG fuselage (`cad/fuselage_upper.stl` and `cad/fuselage_lower.stl`), twin SG90 servos driving a 1:1 parallelogram linkage, dedicated MR83ZZ ball-bearing wing pivots, 2 mm carbon-fibre spars/ribs, and a 3-panel aluminium foil membrane.

## Two Designs
Use the **Wind-tunnel fuselage** / **Original box fuselage** switch at the bottom of the screen (or press `D`) to compare both iterations without reloading the page:
- **Wind-tunnel fuselage (default):** https://veera6767.github.io/fish-wing-3d/ — `280 × 40 × 36 mm` lofted superellipse fuselage with belly strut pad, tail sting socket, and wings pivoted at `z = 20 mm` on M3 bolts + `2× MR83ZZ` bearings driven by a 10 mm / 20 mm parallelogram linkage.
- **Original box fuselage:** https://veera6767.github.io/fish-wing-3d/?design=original — `200 × 32 × 24 mm` semi-transparent box fuselage with a servo deck (`14.4 mm` shaft spacing) where the wings mount straight onto the SG90 output shafts (`z = 0 mm`, wing plane `37 mm`, end posts `z = 150 mm`) with no drive link or separate bearings.
- **Main difference:** On the original box fuselage, aerodynamic lift loads the wing root as a bending moment directly into the SG90 plastic output bearings. The wind-tunnel design moves the wing pivots onto dedicated MR83ZZ bearings (`z = 20 mm`) so the servos only steer through the linkage.

## Features
- **Interactive 3D STL + Kinematic Viewer**: Orbit, zoom, hover highlight with floating HUD label, and click any subsystem (`Upper Fuselage`, `Lower Fuselage`, `Belly Pad`, `Rear Posts`, `SG90 Servos`, `Drive Linkage`, `Wing Hubs & Bearings`, `Carbon Rods`, `Foil Panels`) to inspect it.
- **Wing Kinematics Controls**: `0°`–`90°` servo slider plus **Open (90°)**, **Close (0°)**, and **Auto-cycle** buttons with live readout of servo angle, wing sweep $\phi = 90^\circ - \text{servo}$, and span $2 \times (7.2 + 150 \cos\phi)$ mm.
- **Exploded View with Leader Lines**: Separates the upper/lower fuselage halves, belly pad, servos, horns/links, wing hubs/bearings, rear posts, carbon rods, and foil panels along their axes with dashed cyan leader lines, labels, and camera auto-dolly/restore.
- **Fullscreen Mode with Slide-Out Edge Tabs**: Toggle via button or `F` (`Esc` exits) to maximize the 3D viewport while keeping slide-out edge drawers for the Assembly Tree and Subsystem Inspector.
- **Camera Presets & Zoom**: `Fit (0)` (live bounding-box auto-fit), `Top (1)`, `Side (2)`, `Front (3)`, `Servo Bay (4)`, `Wing Hub (5)`, Zoom In/Out (`+`/`-`), `See-Through` fuselage toggle (`S`), `Wireframe` (`W`), `Spin` (`A`), and `Reset` (`R`).
- **Optional Webcam Hand-Gesture Control (MediaPipe Hands)**: Starts only when clicked; move an open hand to rotate/zoom the view, hold a fist for 300 ms to close the wings, or hold a steady open palm for 300 ms to open the wings.
- **Wind-Tunnel Estimates & Calculator**: Reference tables from `docs/DESIGN_NOTES.md` plus an interactive tunnel section calculator for span-to-width ratio and estimated blockage at `0°` and `10°` AoA.
- **BOM & Downloads**: Itemized rough cost estimates from `docs/BOM.csv` and direct downloads for STL, STEP, CadQuery, Arduino firmware, and PDF documentation.

## Specifications (Design Estimates)
| Parameter | Value |
| --- | --- |
| Fuselage Dimensions | 280 × 40 × 36 mm (fineness ratio ~7, frontal area ~1,306 mm²) |
| Fuselage Split | Two halves at z = 15 mm, joined by 8× M2 screws |
| Wing Radius | 150 mm (3 foil panels per wing on 2 mm carbon-fibre rods) |
| Span (Open, est.) | ~314 mm (`2 × (7.2 + 150 × cos φ)` mm) |
| Wing Area (Open, est.) | ~353 cm² |
| Wing Plane Height | ~38.5 mm above fuselage floor |
| Servo Shafts | x = 0, y = ±7.2 mm (2× SG90, Arduino Nano D9/D10, switch D2) |
| Wing Pivots | x = 20 mm, y = ±7.2 mm (M3 bolt + 2× MR83ZZ bearings each) |
| Parallelogram Drive | 10 mm horn arm, 10 mm hub arm, 20 mm link (1.2 mm piano wire) |
| Ventral / Tail Mounts | 30 × 30 mm belly pad (4× M3 inserts at x = 80 mm); ø8 × 45 mm tail sting socket |
| Rough BOM Total | about 1,560–3,260 INR (rough estimates; not checked against current listings) |

## Key Estimates (`docs/DESIGN_NOTES.md`)
Assumes air `1.2 kg/m³`, $C_L \approx 0.6$, aspect ratio $\approx 2.8$, $\approx 10^\circ$ AoA.

| Speed | Dynamic Pressure (Est.) | Total Lift (Est.) | Root Bending / Wing (Est.) |
| --- | --- | --- | --- |
| 8 m/s | 38 Pa | 0.8 N | 0.026 N·m |
| 10 m/s | 60 Pa | 1.3 N | 0.041 N·m |
| 15 m/s | 135 Pa | 2.9 N | 0.092 N·m |

| Tunnel Section | Span / Width (Est.) | Blockage at 0° (Est.) | Blockage at 10° (Est.) |
| --- | --- | --- | --- |
| 300 × 300 mm | 1.05 | 1.5% | 8.3% |
| 450 × 450 mm | 0.70 | 0.6% | 3.7% |
| 600 × 600 mm | 0.52 | 0.4% | 2.1% |

## Tools & Tech Stack
CadQuery, Three.js, React 19, TypeScript, MediaPipe Hands, Vite 6, Tailwind CSS, Arduino

## Run Locally
```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Build static production bundle
npm run build
```

## License
No `LICENSE` file has been added yet. Choose and add a license (for example MIT) before redistributing.
