#!/usr/bin/env bash
# What the layout check says about one template, in full.   bash scripts/videos/check-job.sh <template-id>
export PATH="$(ls -d /opt/hostedtoolcache/node/22.*/x64/bin | tail -1):$PATH"
H=social/templates; W=/tmp/w; mkdir -p $W/compositions $W/assets; python3 $H/$1/build.py $W $H/$1/example.json
npx --yes hyperframes@0.10.45 check $W --json --no-contrast --no-craft | python3 -c "
import json,sys; t=sys.stdin.read(); j=json.loads(t[t.index('{'):])
for f in j['layout']['findings']:
    if f.get('severity')=='error': print(json.dumps({k:v for k,v in f.items() if k not in ('fixHint',)})[:600])
"
