// what lies OVER the picture: text, and layers without any text (fade, vignette, bar, a cut to black). Test of plan/fast_render.mjs
import React from "react";
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from "remotion";
import { E_, Man } from "../batch/engine";
import { MOVES } from "../inkbeat/char/moves";
import { useFonts } from "../inkbeat/core/frame";
import { boxG, M } from "../inkbeat/core/kit";
import { aim } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import { YOU } from "../first/cast";
import { MOODS } from "../inkbeat/core/moods";
const T: React.FC<{ wrap?: string }> = ({ wrap }) => { const f = useCurrentFrame(), t = f / 30; if (!useFonts()) return null; const cap = (s: string) => <div style={{ position: "absolute", left: 0, right: 0, top: 1300, textAlign: "center", fontFamily: "Poppins, Arial", fontWeight: 800, fontSize: 92, color: "#fff" }}>{s}</div>;
  return <AbsoluteFill style={wrap ? { filter: wrap } : {}}><View mood={MOODS.day} cam={aim([0, 1.4, 5], [0, 1.2, 0], 30, 0.5)} t={t} focus={[0, 1.2, 0]} blur={0}><M g={boxG(30, 0.1, 12)} c="#c8a070" p={[0, -0.05, 0]} /><Man spec={YOU} p={[0, 0, 0]} yaw={0.2} rig={MOVES.walk(t * 6)} t={t} face={E_("happy")} /></View>
    {f < 4 ? cap("only text") : null}
    {f >= 4 && f < 8 ? <><AbsoluteFill style={{ backgroundColor: "#000", opacity: (f - 3) * 0.2 }} />{cap("fade and text")}</> : null}
    {f >= 8 && f < 12 ? <AbsoluteFill style={{ backgroundColor: "#000", opacity: 0.9 - (f - 8) * 0.2 }} /> : null}
    {f >= 12 && f < 15 ? <AbsoluteFill style={{ background: "radial-gradient(circle, rgba(0,0,0,0) 40%, rgba(120,0,0,0.8) 100%)" }} /> : null}
    {f >= 15 && f < 18 ? <><div style={{ position: "absolute", left: 100, top: 200, width: 500, height: 90, border: "8px solid #fc3", borderRadius: 20 }} />{cap("frame")}</> : null}
    {f >= 20 && f < 23 ? <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}><circle cx={540} cy={500} r={100 + 90 * (f - 20)} fill="none" stroke="#e03030" strokeWidth={40} /></svg> : null}
    {f >= 23 && f < 27 ? <><AbsoluteFill style={{ backgroundColor: "#000", opacity: [0.004, 0.3, 0.6, 0.9][f - 23] }} /></> : null}
    {f === 18 ? <AbsoluteFill style={{ backgroundColor: "#000" }} /> : null}</AbsoluteFill>; };
registerRoot(() => <Composition id="Layers" component={T} durationInFrames={28} fps={30} width={1080} height={1920} defaultProps={{} as { wrap?: string }} />);
