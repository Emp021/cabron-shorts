# Worked example: a hero car modelled in Sculta

A cartoon hatchback with glass, turning wheels and a driver whose hands hold the wheel. Copy it into a project made from
`templates/`:

| file | goes to | what it is |
|---|---|---|
| `src/Car.tsx`, `src/index.tsx` | `src/car/` | loader, `HeroCar`, `wheelSpin`, the `driving` pose, and a check scene |
| `public/car.glb` | `public/car/` | the finished model: all a render needs |
| `public/car.sculta` | `public/car/` | its script, to change the shape (needs Sculta, see SETUP.md) |

Check it: `node plan/stills.mjs --entry src/car/index.tsx --jobs jobs.json --out out/car` with
`[{ "id": "drive", "comp": "CarDemo" }, { "id": "xray", "comp": "CarDemo", "props": { "cut": true } }]`.

The driver pose is checked at 1.8 m tall. For another height, look at the `cut` view and move the seat or wheel.
