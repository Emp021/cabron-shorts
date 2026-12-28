// node plan/engine_guide.mjs   -> plan/ENGINE_GUIDE.md: everything a new Short can use, one line each, read from the code itself. Read the guide
// instead of the source files; open a source file only for the one part you really change. Runs in 2 s: run it whenever src/ changed.
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
const one = (s, n) => { s = s.replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const parse = (f) => { const src = fs.readFileSync(f, "utf8"), sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS), out = [];
  const note = (n) => { const r = ts.getLeadingCommentRanges(src, n.getFullStart()) ?? []; const c = r.at(-1); if (!c) return ""; const t = src.slice(c.pos, c.end).replace(/^\/\*\*?|\*\/$/g, "").replace(/^\s*(\*|\/\/)\s?/gm, ""); return /^\s*-{4,}/.test(t) ? "" : t; };
  for (const n of sf.statements) { if (!n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) { const name = d.name.getText(), i = d.initializer; let kind = "value", sig = "";
      if (d.type && /React\.(FC|FunctionComponent)/.test(d.type.getText())) { kind = "part"; const a = d.type.typeArguments?.[0]; sig = a ? a.getText().replace(/\/\*\*?[\s\S]*?\*\//g, "").replace(/;\s*}/, " }").replace(/\breadonly\b/g, "") : ""; }
      else if (i && (ts.isArrowFunction(i) || ts.isFunctionExpression(i))) { kind = "fn"; sig = "(" + i.parameters.map((p) => p.getText()).join(", ") + ")" + (i.type ? ": " + i.type.getText() : ""); }
      else if (i && ts.isObjectLiteralExpression(i)) { kind = "set"; sig = i.properties.map((p) => p.name?.getText() ?? "…").join(" "); } else if (i) sig = "= " + i.getText();
      out.push({ name, kind, sig, note: note(n) }); }
    else if (ts.isFunctionDeclaration(n)) out.push({ name: n.name.text, kind: /^[A-Z]/.test(n.name.text) ? "part" : "fn", sig: "(" + n.parameters.map((p) => p.getText()).join(", ") + ")", note: note(n) });
    else if (ts.isTypeAliasDeclaration(n)) out.push({ name: n.name.text, kind: "type", sig: n.type.getText().replace(/\/\*\*?[\s\S]*?\*\//g, ""), note: note(n) }); }
  return out; };
const L = [], line = (x, s, c) => L.push(`- \`${x.name}\`${x.sig ? " " + one(x.sig, s) : ""}${x.note ? " // " + one(x.note, c) : ""}`);
const file = (f, s = 170, c = 110, keep = () => true) => { const p = parse(f).filter(keep); if (!p.length) return; L.push(`\n### ${f.replace(/\\/g, "/")}`); p.forEach((x) => line(x, s, c)); };
L.push("# Engine guide (written by plan/engine_guide.mjs, do not edit)", "One line per thing: name, inputs, what it is. `part` names are React components. Units are metres, y is up, characters look along +z.");
L.push("\n## The Short's frame: every Short is `buildShort({ plan, moods, setups, joins, movers, animals })`"); file("src/batch/engine.tsx", 260, 150); file("src/batch/openings.tsx", 260, 150);
L.push("\n## Camera, hands, materials"); for (const f of ["rig.ts", "shots.ts", "ik.ts", "kit.tsx", "keepApart.ts", "blurPlan.ts", "liquid.tsx", "water.tsx", "castLight.tsx", "glb.tsx"]) file("src/inkbeat/core/" + f, 150, 90, (x) => x.kind !== "type");
L.push("\n## Moods (light and grade)"); file("src/inkbeat/core/moods.ts", 300, 90, (x) => x.kind !== "type");
L.push("\n## Characters: moves, faces, clothes"); for (const f of ["moves.ts", "motion.ts", "emotions.ts", "speak.ts", "hold.ts", "cast.ts", "Character3D.tsx", "family.ts"]) file("src/inkbeat/char/" + f, f === "moves.ts" || f === "emotions.ts" ? 1500 : 420, 90);
L.push("recorded movements on hand (src/inkbeat/mocap, use with motionOf; 2,400 more: python plan/motion.py find): " + (fs.existsSync("src/inkbeat/mocap") ? fs.readdirSync("src/inkbeat/mocap") : []).map((f) => { const s = fs.readFileSync("src/inkbeat/mocap/" + f, "utf8"); return `${f.slice(0, -3)} (${/\/\/ \S+ (.*?):/.exec(s)?.[1]}, ${Math.round((s.split("\n").length - 2) / 30)} s)`; }).join(", "));
{ const S = new Set(); for (const d of fs.readdirSync("vo").filter((d) => d.startsWith("sfx_"))) for (const f of ["picks_final.json", "picks.json"]) if (fs.existsSync(`vo/${d}/${f}`)) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(`vo/${d}/${f}`, "utf8")))) if (v?.source) S.add(k);
  L.push(`\n## Sounds on hand (free, credited; use these names as cues and nothing has to be searched)\n${[...S].sort().join(" ")}`); }
L.push("\n## Animals"); file("src/inkbeat/animal/Animal.tsx", 200, 90, (x) => x.kind !== "type"); L.push("species: " + fs.readdirSync("plan/animal/species").filter((f) => f.endsWith(".py")).map((f) => f.slice(0, -3)).join(", "));
L.push("\n## Prop library"); for (const f of fs.readdirSync("src/inkbeat/props").filter((f) => /\.tsx?$/.test(f) && !/index|PropSheet/.test(f))) file("src/inkbeat/props/" + f, 105, 60, (x) => x.kind === "part");
L.push("\n## Places and props of earlier Shorts (import and reuse; change the light and dressing)");
for (const d of fs.readdirSync("src").filter((d) => !/^(inkbeat|batch|lab|demo|pov|compare)$/.test(d))) for (const f of fs.existsSync("src/" + d) && fs.statSync("src/" + d).isDirectory() ? fs.readdirSync("src/" + d).filter((f) => /^(sets|court|places|pack|Cow|Husky).*\.tsx$/.test(f)) : []) { const p = parse(`src/${d}/${f}`).filter((x) => x.kind === "part"); if (p.length) { L.push(`\n**src/${d}/${f}**: ` + p.map((x) => `\`${x.name}\`${x.note ? " (" + one(x.note, 58) + ")" : ""}`).join(", ")); } }
fs.writeFileSync("plan/ENGINE_GUIDE.md", L.join("\n") + "\n"); const n = L.join("\n").length; console.log(`plan/ENGINE_GUIDE.md: ${L.length} lines, ${(n / 1000).toFixed(0)}K characters, about ${(n / 3600).toFixed(0)}K tokens`);
