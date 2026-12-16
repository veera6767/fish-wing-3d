# Foil Folding Wing: flying-fish-inspired test model

Two parallel SG90 servos fan an aluminium-foil wing open (servo 90°) and closed (servo 0°).

| Path | What it is |
|---|---|
| `index.html` | Interactive 3D model (three.js). Switch between the wind-tunnel fuselage and the original box fuselage. |
| `firmware/foil_wing_servo.ino` | Arduino Nano code for the foil wing (0° closed, 90° open). |
| `firmware/folding_wing_original.ino` | Code for the first cloth-wing design. |
| `cad/` | Wind-tunnel fuselage: STL (print), STEP (CAD), CadQuery build script. |
| `docs/` | Design PDFs: wind-tunnel fuselage, foil wing, original cloth wing. |

Publish the page: GitHub Settings > Pages > Deploy from a branch > main > / (root).
