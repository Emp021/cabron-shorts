# Sets and materials

## Painted surfaces, never flat color
Every set material has three layers:
- a large value drift (±4–8% over 0.3–1 m);
- brush strokes along the grain (±3%);
- edge wear (a 1–2 px light top edge, grime in the corners).

Each board, tile or brick varies ±5% in value and ±3° in hue. No per-pixel noise below 3 px. Aim for a **texture
energy ≥ 0.45** (a flat-color first pass measured ~0.19). Ink density and texture energy are the two numbers that most
separate a premium frame from a cheap one.

### Per-material recipes
- planks: boards 0.15–0.25 m, seams, staggered joints, ±6% per board;
- siding (`tex="siding"`): long 0.17 m lap boards, a hard shadow under each lap, rain streaks; no butt joints and no nails
  (planks on a house read as a crate);
- road (`asphalt`): aggregate, tar-sealed cracks, a repair patch; pavement (`concrete`): broom lines, stains, pits, cracks;
- lawn (`grass`): broad lush and dry patches, clumps with a dark root and lit tips, a little clover; foliage: three layers of
  real leaves with midribs;
- roof tiles and shingles: staggered rows 0.2–0.25 m with a row-shadow line, ±8%, a few darker or mossy;
- stone 0.4 × 0.25 m and brick 0.22 × 0.07 m, mortar 1.5–2 px, chipped corners, moss at the base;
- plaster: a ±3% mottle, grime toward the floor, a wallpaper motif every 60–80 px;
- metal: toon bands plus one sharp streak;
- fabric: soft two-tone folds and stitched edges.

Texture lines (planks, shingles, joints) are painted into the textures at 1–2 px, not inked in post.

### Textures must not read as dirt
- Flat painted surfaces stay quiet (detail strength): plaster 0.25, wood 0.22, metal 0.15, paper 0.3, fabric 0.45.
- Structural materials stay strong: planks and stone 0.6, brick, roof tiles and shingles 0.7, rock 0.6, grass 0.55.
- Object-space paint drift ~0.025; clarity sharpen ~0.22 (0.45 pumped the brush scribbles into grime).

### Gloss
A light bevel highlight line on the top edges of boxy props gives a toy sheen. Keep everything else matte-ish.

## The prop library: dress sets from it first (2026-12)
`src/inkbeat/props/` holds 57 ready props, all real scale, standing on y = 0, a pure function of their props, and all
on the painted maps with relief. Import from `./inkbeat/props`; each takes `{ p, yaw, s, seed }` plus its own options.
- **nature:** Tree, Pine, Palm, Bush, Rock, Scrub (dry for desert), Flowers, GrassTuft; living and heavy ones: Grass, BranchTree, Boulder, Cliff (next section).
- **street:** StreetLamp (`on`, `light`), TrafficLight (`go`), ParkedCar, Bench, Mailbox (`text`), Planter, Bin,
  Bollard, Hydrant.
- **facade and ground:** HouseWindow (a room behind the glass, curtains or a blind, a plant, sky glint, `shutters`, a flower
  `box`, `lit`), Leaves, Pebbles, Crack, Manhole, Drain. It faces +z: turn it with `yaw` toward the street. A window that shows
  its back is a blank cream rectangle (shipped twice).
- **home:** Bookshelf, Table, Chair, Rug, PottedPlant, Globe (`spin`), DeskLamp (`on`), WallClock (`hour`),
  AlarmClock (`text`), BookStack (`n`), Mug (`fill`).
- **farm:** Barn, Fence (`a`, `b`, `n`), HayBale, Barrel, Crate (`size`), Sack, Sandbag, Stool (`tip`), Pail (`fill`).
- **hero (close-ups):** HeroBarrel (`tap`), HeroCrate (`full`), HeroHydrant, HeroStreetLamp (`on`, `light`), HeroMailbox (`text`, `open`,
  `letters`), HeroBench, HeroBookshelf, HeroGlobe (`spin`), HeroPlant (`stand`), HeroDeskLamp (`on`), HeroAlarmClock (`hour`, `ringing`).
- **Light or hero?** Within ~4 m of the lens, or when the story is about it, use the `Hero...` version: separate staves and slats, bolts,
  hinges, readable dials. Behind that keep the light one: it has far fewer parts and reads the same from there.
- **Building a new hero prop** (`props/hero-kit.tsx`): `tube` (bent bars, cables), `plate` (bevelled outlines with holes), `smoothLathe`
  (bells, shades, fruit with no facets), `merged` (rivets and bolts as one mesh), `tint` (each board its own shade). Lay loose parts ON
  something (letters first floated inside the mailbox), and look at the back as well as the front.
- `seed` varies the shape (canopies, leaves, book colours), so ten trees from one component never look cloned.
- Painted maps for props (added to `mat/paint.ts`, all neutral and tintable, so any colour works): `bark`, `foliage`,
  `paint` (a coat with worn chips), `hay`, `clay` (pots, mugs), `concrete`, `weave` (sacks, rugs, book cloth), on top
  of the set maps (planks, wood, brick, roofTiles, rock, metal, paper...). `<M tex="bark" bump={1.4} />`: `bump`
  scales that mesh's share of the relief (0 flat, 1.6 strong). Relief only shows when the mood has `toon.bump: 1`.
- A turned prop with vertical staves (barrel, bucket): `latheStaves()` swaps the lathe UVs so a `planks` map on
  `mapping: "uv"` runs up the prop instead of round it.
- **Gate:** a new or changed prop goes into `CATALOGUE` (props/index.tsx) and is checked on its sheet before use:
  render `PropSheet-<cat>` and `PropClose-<cat>` with `--sequence`, tile with
  `python plan/props/prop_sheet.py out/props/<cat> Name1,Name2,...`, and look at every tile at 100%.
- Lessons from the library's own sheets: a frond made of round discs reads as a flower (make blades long and narrow); a
  flat door slab on a rounded box pokes its corners out; a stack of spheres reads as a snowman (turn a profile with
  `lathe()`); planks box-mapped on a barrel run round it; mid greys and pale metals wash to white under the day grade
  (pick them a step darker); paint chips on a car body read as spots (use `metal` at low bump on smooth bodies).
- Pass `width`/`height` from `useVideoConfig()` to `<View>` on any frame that is not 1080 x 1920: the view's canvas
  defaults to 1080 x 1920 and a square frame showed a cropped, zoomed middle.

## Living nature: grass, trees, rock, water, mist (2026-12)
`src/lab/Nature.tsx` (composition `Nature`) uses all of these in one set: copy from it, and re-check it after any change.

| piece | use it for | notes |
|---|---|---|
| `<Grass w d t />` | any lawn or meadow within ~15 m of the lens | real blades in the wind. `keep(x, z)` 0..1 cuts out paths, floors and water and shortens trodden grass; `ground(x, z)` follows a hill. Lay it over a ground mesh of a darker green with `tex="grass"` |
| `<BranchTree t h cols />` | trees near the action | real limbs and ~5000 leaves; pink blossom through `cols`. Far background: `Tree` is enough |
| `<Boulder s />`, `<Cliff w h d />` | rock the camera gets near | the geometry is pushed out, so the silhouette breaks up too. `rockify(geometry, amount, size)` does the same to your own dense indexed mesh |
| `<Waterfall>`, `<River>`, `<Pool>` (`core/water.tsx`) | running water | the pattern travels and never stretches; it takes the light of the mood. `p` of a waterfall is its lip |
| `<View air={{ mist: [{ at, r }] }}>` | where water lands | soft puffs and droplets that fade at a surface. At night lower `k` or darken `color` |

- Pass the shot's `t` to every one of them: wind and water are pure functions of time.
- **Define `keep` and `ground` outside the component.** A new function on every render rebuilds the whole lawn each frame.
- A waterfall needs a calm strip of rock behind it (`<Cliff calm={[x, halfWidth]} />`), or the rock pokes through the water.
- Stand feet and posts straight into the grass: the blades cover the contact and no ink scribble appears there.
- Cost at 1080 x 1920 on an old desktop GPU: 1.02 s per frame with all of it in a wide shot, against 1.01 s for the same shot
  with the simple props; the denser `Nature` set takes 1.22 s. Measure yours with `plan/lab_clip.mjs`.
- Tested and left out: soft-edged shadows by distance (PCSS, 3.4 times the render time), light from a sky probe (no visible
  change in this look), marched light shafts (weak, and they grey the set out).

## Relief and hero-prop maps (from the light-kit port)

- With `toon.bump: 1` every painted tile becomes a height map too: mortar, grain and seams sink, light paint rises, and the
  key picks them out. Per material, `toonMaterial({ bump: 0..2 })` scales it (0 = always flat; 1.6 on a crust).
- The relief fades out between 2.5 and 9 m from the lens (`setToonLook({ bumpFar })` moves the far end), so distant fine
  detail never shimmers. Check every new set in motion with flicker.py anyway.
- The relief also fades out where a map is magnified (a texel wider than ~1.5 screen pixels, e.g. a macro on a 512 px
  crust): a bilinear map's slope is flat per texel, so relief there drew texel-sized facets and stair-stepped specks
  that crawled under a push-in. Tested in motion on the bakery (2026-12-17): wide and medium shots show no shimmer
  with relief on (temporal fine-detail change within 3-12% of relief off, 0 flicker spikes); the macro shimmered
  (+17%) until this fade, then matched relief off (+4%). For a hero prop that goes to macro, give it a bigger map
  (1024+) so the relief survives the close-up.
- The generic tiles are fine for walls and floors. **Anything the camera gets close to gets its own painted map** on its
  own UVs: `toonMaterial({ color: "#ffffff", map: canvasTex(key, w, h, draw), bump })`, drawn with a seeded `mulberry()`
  (never Math.random). The loaf test: a crust with browned blotches, score cuts and flour specks read as bread; the
  generic "sand" tile read as an orange ball.

## Hero props in Sculta (vehicles, machines, appliances near the lens)
Boxes and cylinders are fine for the set, but the one to three hard objects a Short is about (a car, a machine, an appliance)
look like stacked blocks. [Sculta](https://github.com/wrong-nebula/sculta) turns a one-page text script into a clean `.glb` in
about a second. It is a separate tool under GPL-3.0-or-later: install it yourself (SETUP.md), never copy its code into a
project or this skill. The skill works without it, but then say so: the parts review asks for a modelled vehicle or machine whenever one is near the lens.
- **Use it in one line:** put the `.glb` into `public/`, name it in `buildShort({ ..., models: ["taxi/taxi.glb"] })`, then `<Model file="taxi/taxi.glb" look={{ body: { c: "#f2b632", tex: "metal", bump: 0.3 }, tyre: { c: "#24242a" } }} />`; `useGlb(file)`
  gives the parts by name, for wheels that turn (`src/inkbeat/core/glb.tsx`). Keep every model and its script: the next Short uses it again.
- **Not for** characters, animals, faces, foliage or cloth: use the kits above.
- Worked example: `examples/sculta-car/` (script, `.glb`, the loader, paint, glass, turning wheels, a driver who holds the wheel).
- One named part per material. In React give each part its own `M` with our textures: ink and relief work on it unchanged.
- Script: x forward, y side, z up, metres. In three.js that becomes (x, z, -y), and each mesh needs its `matrixWorld` applied.
- Version 0.4.7: the GitHub docs are ahead of the npm release (`fillet2d` is missing: use `bevel(vertical, r)`), `mirror(x)`
  keeps the original too, and a script may make at most 2048 macro calls.
- **Fit the prop to the character, not the other way round:** arms reach ~0.43 m at 1.8 m tall. Print the shoulder, hand and
  foot positions, move the prop to them, then check with the body panels off (`cut`).
- **Wheels:** more than half a spoke gap per frame looks like rolling backwards. Use `wheelSpin(metres, topSpeed)`.
- Check it like any prop: full-size stills from front, back and close, then a short moving clip through `flicker.py`.

## Dense set dressing
- **≥ 12 distinct props in view in every framing**, plus ground clutter on every walkable surface (references show
  12–25 props and hundreds of small repeated elements per frame; a sparse first pass had 3–8).
- A foreground element within 1–2 m of the lens (DOF-blurred) in about half the shots.
- One story prop for the line being spoken.
- No empty or unfinished set areas and no meaningless backdrops.

What to dress, for example:
- houses: 2–3 lit windows with curtains and interior silhouettes, a porch lamp, shutters, a chimney, a gutter and
  downspout, a flower box, a house number; vary roof color and pitch;
- a market street: stalls with awnings, crates and barrels, a lantern, signs, a bench, a bulletin board;
- every window shows something behind it (an interior or the outside view).

## Buildings people walk out of
A dark panel on a solid box looks like a doorway until someone walks out: then they come through the wall. Use `doorBox(w, h, d, doorW,
doorH, deep)` from `props/shared.tsx` (a block with a real opening), line the hall with thin dark boxes, build the frame from three
pieces and let the door swing past 90° so nobody brushes it. Example: `House` in `examples/splash/src/sets.tsx`. The same goes for
anything that is entered or poured into: a tank, a barrel, a box or a car needs a real hole.

## The floor is half of a vertical frame
In 9:16 the ground fills the lower 40%. Never leave it one flat colour: cracks, leaves, grit in the gutter, tufts along an edge, a
manhole or a drain, a cast shadow crossing it. Thin small detail (blades, grit) takes `ink={false}`, or the outline turns it into
black scribble.

## Real scale and toy feel
With a character ≈ 1.6–2.0 m tall:
- door 2.05–2.3 m, window 1.1–1.3 m, table 0.75 m, counter 0.9 m;
- lamp post 3.5–4 m, barrel 1.0 m, crate 0.6–0.8 m;
- house eave 3.2–3.8 m, two-story house 6–7.5 m;
- kids 0.85–1.45 m.

Props are toy-like: slightly chunky, rounded bevels, thick boards.

## Sky, clouds, sea, weather
- The sky is a clean three-stop gradient with no noise.
- Clouds: layered painterly lobes, the lit side +15–25 L\*, soft lit rims (never thin white outlines), parallax at 2–3
  depths. Never flat 2D cut-outs.
- Water and splashes as clean cartoon shapes with outlines.
- Rain only in exterior worlds and outside windows, never inside a room; vary its length, opacity and depth.

## No real brands
No real brands or logos on props and screens: phones and laptops without real brand marks, invented product labels.
