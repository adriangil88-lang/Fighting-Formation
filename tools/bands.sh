#!/bin/bash
# bands.sh N -> /tmp/bands/mN_k.png
n=$1; mkdir -p /tmp/bands
w=$(python3 -c "from PIL import Image;Image.MAX_IMAGE_PIXELS=None;print(Image.open('/home/claude/ff29/data/FF-29_Map-$(printf %02d $n).jpg').size[0])")
k=0
for x in $(seq 0 1703 $((w-1))); do
 for y in 0 1100; do
  python3 /home/claude/ff29/tools/render_terrain.py $n $x $y $((x+1703)) $((y+1104)) 0.78 /tmp/bands/m${n}_$k.png; k=$((k+1))
 done
done
ls /tmp/bands | grep "^m${n}_"
