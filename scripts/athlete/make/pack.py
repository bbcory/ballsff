# what the app downloads: bodies and moves as plain binary, and the small table that says what is where
import json,base64,os,sys
R='/home/claude/ballsff/'; 
import hashlib; V=hashlib.sha1(b''.join(open('w/'+f,'rb').read() for f in('body_nba.json','body_nfl.json','clips.bin','match.bin'))).hexdigest()[:8]  # new contents, new names: phones keep these for a year
out=R+'public/rebuild-data/athlete/'; os.makedirs(out,exist_ok=True); [os.remove(out+f) for f in os.listdir(out)]
rig=json.load(open('w/rig.json')); cl=json.load(open('w/clips.json')); B={}
for s in('nba','nfl'):
    p=f'w/body_{s}.json'
    if not os.path.exists(p): continue
    b=json.load(open(p)); open(out+f'{s}-{V}.bin','wb').write(base64.b64decode(b['data'])); B[s]=dict(v=b['v'],t=b['t'])
open(out+f'moves-{V}.bin','wb').write(open('w/clips.bin','rb').read())
open(out+f'match-{V}.bin','wb').write(open('w/match.bin','rb').read()); M=json.load(open('w/match.json'))
j=lambda x:json.dumps(x,separators=(',',':'))
os.makedirs(R+'src/components/rebuild/athlete',exist_ok=True)
open(R+'src/components/rebuild/athlete/athlete-data.ts','w').write(f'''// Written by scripts/athlete/pack.py (see README there). Which file holds what: the bodies, the skeleton and the recorded moves.
export const FILES = {{ version: "{V}" }} as const;
export const BODIES: Record<"nba" | "nfl", {{ v: number; t: number }}> = {j(dict(nba=B['nba'],nfl=B.get('nfl',B['nba'])))};
export const BONES = {j(rig['names'])} as const;
export const PARENT: readonly number[] = {j(rig['par'])};
/** Where each joint is in the standing mesh, in heights. */
export const JOINTS: readonly (readonly [number, number, number])[] = {j([[round(x,5) for x in p] for p in rig['joints']])};
export const CLIPS = {{
'''+''.join(f"  {k}: {{ n: {c['n']}, o: {c['o']}, v: [{c['v'][0]}, {c['v'][1]}], loop: {'true' if c['loop'] else 'false'} }},\n" for k,c in cl['meta'].items())+'} as const;\n'+f'''/** The movement library (match.ts): frames, numbers in each, which bones it holds, and every recording's [first frame, length, has a ball]. */
export const LIBRARY = {{ n: {M['n']}, size: {M['size']}, keep: {j(M['keep'])}, segs: {j(M['segs'])}, moves: {j(M['moves'])} }} as {{ n: number; size: number; keep: number[]; segs: [number, number, number][]; moves: [string, number, number, number][] }};
'''+'export type Move = keyof typeof CLIPS;\n')
