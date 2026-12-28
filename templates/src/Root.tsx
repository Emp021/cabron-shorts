import React from "react";
import { Composition } from "remotion";
import { Demo, DEMO_MOODS } from "./demo/Demo";
import { DemoCast } from "./demo/DemoCast";
import { demoBlur, DemoMove, MOVE_FRAMES } from "./demo/DemoMove";
import { planTotal } from "./inkbeat/core/blurPlan";
import { AnimalTurn, AnimalWalk, TURN_SHOTS } from "./inkbeat/animal/AnimalLookDev";
import { PropSheet, propSheetCount } from "./inkbeat/props/PropSheet";

// DemoHero: a low hero framing with foreground props. Demo: one still. Demo-<mood>: the same frame in each act light. DemoWide: the whole set.
// DemoCast: the three example characters in a row (a landscape family sheet).
// DemoMove: a 3 s beat-rig move (sharp). DemoMoveSub: the same with adaptive motion blur (average with plan/blur_merge.py).
// PropSheet-<cat> / PropClose-<cat>: the prop library's look-dev sheets (tile with plan/props/prop_sheet.py).
// AnimalTurn-<species> / AnimalWalk-<species>: the animal kit's look-dev gate. Build the species first:
//   python plan/animal/animal_build.py <species> public/animals
export const Root: React.FC = () => (
  <>
    <Composition id="Demo" component={Demo} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ mood: "day", wide: false }} />
    <Composition id="DemoHero" component={Demo} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ mood: "dusk", wide: false, hero: true }} />
    <Composition id="DemoWide" component={Demo} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ mood: "day", wide: true }} />
    {DEMO_MOODS.map((m) => (
      <Composition key={m} id={`Demo-${m}`} component={Demo} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ mood: m, wide: false }} />
    ))}
    <Composition id="DemoCast" component={DemoCast} durationInFrames={30} fps={30} width={1920} height={1080} defaultProps={{ mood: "day" }} />
    <Composition id="DemoMove" component={DemoMove} durationInFrames={MOVE_FRAMES} fps={30} width={1080} height={1920} defaultProps={{} as React.ComponentProps<typeof DemoMove>} />
    <Composition id="DemoMoveSub" calculateMetadata={() => { const plan = demoBlur(); return { durationInFrames: planTotal(plan), props: { plan } }; }} component={DemoMove} durationInFrames={1} fps={120} width={1080} height={1920} defaultProps={{} as React.ComponentProps<typeof DemoMove>} />
    {["nature", "street", "home", "farm", "hero"].map((cat) => (
      <React.Fragment key={cat}>
        <Composition id={`PropSheet-${cat}`} component={PropSheet} durationInFrames={propSheetCount(cat)} fps={30} width={1080} height={1080} defaultProps={{ cat, close: false }} />
        <Composition id={`PropClose-${cat}`} component={PropSheet} durationInFrames={propSheetCount(cat)} fps={30} width={1080} height={1080} defaultProps={{ cat, close: true }} />
      </React.Fragment>
    ))}
    {["dog", "wolf", "cow", "dobie", "dobiepup", "husky"].map((sp) => (
      <React.Fragment key={sp}>
        <Composition id={`AnimalTurn-${sp}`} component={AnimalTurn} durationInFrames={TURN_SHOTS.length} fps={30} width={1080} height={1350} defaultProps={{ species: sp }} />
        <Composition id={`AnimalWalk-${sp}`} component={AnimalWalk} durationInFrames={120} fps={30} width={1080} height={1350} defaultProps={{ species: sp, gait: "walk" as "walk" | "trot" }} />
      </React.Fragment>
    ))}
  </>
);
