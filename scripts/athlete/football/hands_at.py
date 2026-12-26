"""Where his palms are when the ball lands (frame 11) in every catch of the two packs: python hands_at.py writes
src/components/rebuild/gameday/hands-at.ts from what two_make.py last made. Heights from where he stands: left, up, ahead."""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, "../../../../source/football2/work")
rows = {}
for g in ("catches", "coverage"):
    for k, c in json.load(open(os.path.join(WORK, g + ".json"))).items():
        o = c["men"][0]
        if k.startswith("ct") and "ball" in o and o["ball"][34] > -5:
            rows[k] = [round(x, 2) + 0.0 for x in o["ball"][33:36]]
with open(os.path.join(HERE, "../../../src/components/rebuild/gameday/hands-at.ts"), "w", encoding="utf8", newline="\n") as f:
    f.write("// Written by scripts/athlete/football/hands_at.py: where his palms are as the ball lands, in heights: left, up, ahead of where he stands (before any flip).\n")
    f.write("export const HANDS_AT: Readonly<Record<string, readonly [left: number, up: number, ahead: number]>> = {\n")
    f.writelines(f"  {k}: [{', '.join(str(x) for x in v)}],\n" for k, v in rows.items())
    f.write("};\n")
print(len(rows), "catches")
