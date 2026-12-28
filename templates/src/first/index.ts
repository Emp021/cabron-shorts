import { registerRoot } from "remotion";
import { batchRoot } from "../batch/engine";
import { First } from "./Short";
registerRoot(batchRoot("First", First));
