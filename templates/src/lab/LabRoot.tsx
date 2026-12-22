// Look-dev sheets for poses and faces, and a movement clip. Register your Short's check still here too, then:
//   node plan/stills.mjs --entry src/lab/index.ts --jobs jobs.json --out out/lab --tabs 1
import React from "react";
import { Composition } from "remotion";
import { Faces } from "./Faces";
import { MOVE_CLIP, MoveClip } from "./MoveClip";
import { Nature } from "./Nature";
import { GAP, Poses } from "./Poses";
import { SOLID_DEMO, SolidDemo } from "./SolidDemo";
import { SOLID_FRAMES, SolidLab } from "./SolidLab";

export const LabRoot: React.FC = () => (
  <>
    <Composition id="MoveClip" component={MoveClip} durationInFrames={MOVE_CLIP} fps={30} width={1280} height={720} />
    <Composition id="SolidDemo" component={SolidDemo} durationInFrames={SOLID_DEMO} fps={30} width={720} height={720} defaultProps={{ solid: true }} />
    <Composition id="SolidLab" component={SolidLab} durationInFrames={SOLID_FRAMES} fps={30} width={960} height={720} />
    <Composition id="Nature" component={Nature} durationInFrames={300} fps={30} width={1080} height={1920} defaultProps={{} as React.ComponentProps<typeof Nature>} />
    <Composition id="Poses" calculateMetadata={({ props }) => ({ width: Math.round(((props.legacy?.length ?? props.items.length) * (props.gap ?? GAP) * 540) / (props.cam?.h ?? 2.15)) * 2, height: 1080 })} component={Poses} durationInFrames={1} fps={30} width={1920} height={1080} defaultProps={{ items: ["stand"], mood: "day" } as React.ComponentProps<typeof Poses>} />
    <Composition id="Faces" component={Faces} durationInFrames={1} fps={30} width={1920} height={1080} defaultProps={{} as React.ComponentProps<typeof Faces>} />
  </>
);
