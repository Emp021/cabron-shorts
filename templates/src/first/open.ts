import { registerRoot } from "remotion";
import { openRoot } from "../batch/openings";
import { MOODS } from "../inkbeat/core/moods";
import { OPEN } from "./openings";
registerRoot(openRoot("First", MOODS, OPEN));
