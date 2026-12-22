#!/bin/sh
# Builds the car GLBs, one Blender per car: tools/blender/cars/b.sh [--fast] [wheels] [car ids]   (no ids = everything)
D="$(cd "$(dirname "$0")" && pwd)"
B=/Applications/Blender.app/Contents/MacOS/Blender
F=""; [ "$1" = "--fast" ] && { F="--fast"; shift; }
[ $# -eq 0 ] && set -- $($B -b --factory-startup --python "$D/build.py" -- --list | grep '^ID ' | cut -c4-)
printf '%s\n' "$@" | xargs -P 8 -I{} sh -c "$B -b --factory-startup --python '$D/build.py' -- $F {} 2>&1 | grep -v '^Blender\|^\$\|unregistered'"
