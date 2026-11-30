#!/bin/bash
# zoom.sh MAP HEX [half=260] [scale=1.3] -> /tmp/z_MAP_HEX.png (lado a lado)
python3 - "$@" <<'P'
import sys,subprocess,json
n=int(sys.argv[1]);h=sys.argv[2];r=int(sys.argv[3]) if len(sys.argv)>3 else 260;sc=sys.argv[4] if len(sys.argv)>4 else '1.3'
m=json.load(open(f'/home/claude/ff29/data/maps/map{n:02d}.json'))['hexes'][h]
x,y=int(m['x']),int(m['y'])
subprocess.check_call(['python3','/home/claude/ff29/tools/render_terrain.py',str(n),str(max(x-r,0)),str(max(y-r*0.8,0)).split('.')[0],str(x+r),str(int(y+r*0.8)),sc,f'/tmp/z_{n}_{h}.png','--side'])
P
