// The prop library: import props from here. Every prop takes { p, yaw, s, seed } plus its own options, stands on
// y = 0, is real scale and a pure function of its props. CATALOGUE lists them for the look-dev sheet (PropSheet).
import React from "react";
import { Barn, Barrel, Crate, Fence, HayBale, Pail, Sack, Sandbag, Stool } from "./farm";
import { AlarmClock, BookStack, Bookshelf, Chair, DeskLamp, Globe, Mug, PottedPlant, Rug, Table, WallClock } from "./home";
import { Bush, Flowers, GrassTuft, Palm, Pine, Rock, Scrub, Tree } from "./nature";
import { BranchTree, Grass } from "./foliage";
import { Boulder, Cliff } from "./rock";
import { Crack, Drain, HouseWindow, Leaves, Manhole, Pebbles } from "./facade";
import { HeroBarrel, HeroBench, HeroCrate, HeroHydrant, HeroMailbox, HeroStreetLamp } from "./hero";
import { HeroAlarmClock, HeroBookshelf, HeroDeskLamp, HeroGlobe, HeroPlant } from "./heroHome";
import { Bench, Bin, Bollard, Hydrant, Mailbox, ParkedCar, Planter, StreetLamp, TrafficLight } from "./street";

export * from "./facade";
export * from "./farm";
export * from "./foliage";
export * from "./hero";
export * from "./heroHome";
export * from "./home";
export * from "./nature";
export * from "./rock";
export * from "./street";
export { Place, hash as propHash, rbox, lathe, extrude, doorBox } from "./shared";
export type { PropBase } from "./shared";

export type PropCat = "nature" | "street" | "home" | "farm" | "hero";
/** el: the prop at the origin; size: its bounding height/width in metres (frames the sheet camera) */
export type PropEntry = { name: string; cat: PropCat; size: number; y?: number; el: () => React.ReactElement };

export const CATALOGUE: PropEntry[] = [
  { name: "Tree", cat: "nature", size: 4.4, el: () => <Tree seed={2} /> },
  { name: "Pine", cat: "nature", size: 4.6, el: () => <Pine seed={1} /> },
  { name: "Palm", cat: "nature", size: 5.6, el: () => <Palm seed={2} /> },
  { name: "Bush", cat: "nature", size: 1.2, el: () => <Bush seed={3} /> },
  { name: "Rock", cat: "nature", size: 1.1, el: () => <Rock seed={2} /> },
  { name: "Scrub", cat: "nature", size: 0.6, el: () => <Scrub seed={2} /> },
  { name: "Flowers", cat: "nature", size: 0.6, el: () => <Flowers seed={4} /> },
  { name: "GrassTuft", cat: "nature", size: 0.35, el: () => <GrassTuft seed={3} /> },
  { name: "BranchTree", cat: "nature", size: 4.8, el: () => <BranchTree seed={3} t={0} /> },
  { name: "Grass", cat: "nature", size: 1.6, y: 0.2, el: () => <Grass w={2} d={2} t={0} /> },
  { name: "Boulder", cat: "nature", size: 1.6, el: () => <Boulder seed={2} /> },
  { name: "Cliff", cat: "nature", size: 4.4, el: () => <Cliff w={5} h={3} d={3} seed={2} /> },
  { name: "StreetLamp", cat: "street", size: 4.6, el: () => <StreetLamp on={1} /> },
  { name: "TrafficLight", cat: "street", size: 4.0, el: () => <TrafficLight go={0} /> },
  { name: "ParkedCar", cat: "street", size: 3.9, el: () => <ParkedCar yaw={0.5} /> },
  { name: "Bench", cat: "street", size: 1.7, el: () => <Bench /> },
  { name: "Mailbox", cat: "street", size: 1.4, el: () => <Mailbox text="42" yaw={-0.5} /> },
  { name: "Planter", cat: "street", size: 1.0, el: () => <Planter /> },
  { name: "Bin", cat: "street", size: 0.9, el: () => <Bin /> },
  { name: "Bollard", cat: "street", size: 0.9, el: () => <Bollard /> },
  { name: "Hydrant", cat: "street", size: 0.75, el: () => <Hydrant /> },
  { name: "HouseWindow", cat: "street", size: 1.9, y: 1, el: () => <HouseWindow p={[0, 1, 0]} seed={3} shutters="#3a6a8a" box /> },
  { name: "Leaves", cat: "street", size: 1.6, y: 0.1, el: () => <Leaves w={1.4} d={1} /> },
  { name: "Pebbles", cat: "street", size: 0.9, y: 0.1, el: () => <Pebbles w={0.8} /> },
  { name: "Manhole", cat: "street", size: 0.9, y: 0.1, el: () => <Manhole /> },
  { name: "Drain", cat: "street", size: 0.8, y: 0.1, el: () => <Drain /> },
  { name: "Crack", cat: "street", size: 1.3, y: 0.1, el: () => <Crack seed={2} /> },
  { name: "Bookshelf", cat: "home", size: 1.9, el: () => <Bookshelf seed={2} /> },
  { name: "Table", cat: "home", size: 1.3, el: () => <Table /> },
  { name: "Chair", cat: "home", size: 0.95, el: () => <Chair /> },
  { name: "Rug", cat: "home", size: 2.0, y: 0.6, el: () => <Rug /> },
  { name: "PottedPlant", cat: "home", size: 0.8, el: () => <PottedPlant seed={2} /> },
  { name: "Globe", cat: "home", size: 0.65, el: () => <Globe spin={0.6} /> },
  { name: "DeskLamp", cat: "home", size: 0.55, el: () => <DeskLamp yaw={-0.9} /> },
  { name: "WallClock", cat: "home", size: 0.5, y: 0.25, el: () => <WallClock p={[0, 0.26, 0]} hour={3.2} /> },
  { name: "AlarmClock", cat: "home", size: 0.4, el: () => <AlarmClock text="7:00" /> },
  { name: "BookStack", cat: "home", size: 0.3, el: () => <BookStack n={4} seed={3} /> },
  { name: "Mug", cat: "home", size: 0.16, el: () => <Mug /> },
  { name: "Barn", cat: "farm", size: 11, el: () => <Barn /> },
  { name: "Fence", cat: "farm", size: 3.4, el: () => <Fence a={[-1.6, 0]} b={[1.6, 0]} n={3} /> },
  { name: "HayBale", cat: "farm", size: 1.4, el: () => <HayBale yaw={0.4} /> },
  { name: "Barrel", cat: "farm", size: 1.0, el: () => <Barrel /> },
  { name: "Crate", cat: "farm", size: 0.7, el: () => <Crate /> },
  { name: "Sack", cat: "farm", size: 0.65, el: () => <Sack /> },
  { name: "Sandbag", cat: "farm", size: 0.7, el: () => <Sandbag /> },
  { name: "Stool", cat: "farm", size: 0.4, el: () => <Stool /> },
  { name: "Pail", cat: "farm", size: 0.36, el: () => <Pail fill={0.7} /> },
  // the detailed versions, for anything within ~4 m of the lens
  { name: "HeroBarrel", cat: "hero", size: 1.0, el: () => <HeroBarrel /> },
  { name: "HeroCrate", cat: "hero", size: 0.72, y: 0.24, el: () => <HeroCrate /> },
  { name: "HeroHydrant", cat: "hero", size: 0.75, el: () => <HeroHydrant /> },
  { name: "HeroStreetLamp", cat: "hero", size: 3.6, el: () => <HeroStreetLamp /> },
  { name: "HeroMailbox", cat: "hero", size: 1.4, el: () => <HeroMailbox yaw={-0.5} /> },
  { name: "HeroBench", cat: "hero", size: 1.7, el: () => <HeroBench /> },
  { name: "HeroBookshelf", cat: "hero", size: 2.0, el: () => <HeroBookshelf seed={2} /> },
  { name: "HeroGlobe", cat: "hero", size: 0.65, el: () => <HeroGlobe spin={-1.75} /> },
  { name: "HeroPlant", cat: "hero", size: 1.0, el: () => <HeroPlant seed={2} /> },
  { name: "HeroDeskLamp", cat: "hero", size: 0.58, el: () => <HeroDeskLamp yaw={1.0} /> },
  { name: "HeroAlarmClock", cat: "hero", size: 0.36, el: () => <HeroAlarmClock hour={7.13} yaw={0.35} /> },
];
