// Check entry:  node plan/stills.mjs --entry src/car/index.tsx --jobs jobs.json --out out/car
import React from "react";
import { Composition, registerRoot } from "remotion";
import { CarDemo } from "./Car";

registerRoot(() => <Composition id="CarDemo" component={CarDemo} durationInFrames={60} fps={30} width={1080} height={1080} defaultProps={{} as React.ComponentProps<typeof CarDemo>} />);
