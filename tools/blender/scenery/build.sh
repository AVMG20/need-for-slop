#!/bin/sh
# Builds the scenery GLBs: tools/blender/scenery/build.sh [name ...]   (default: every script)
cd "$(dirname "$0")" || exit 1
B=/Applications/Blender.app/Contents/MacOS/Blender
[ $# -eq 0 ] && set -- city low industry nature street race special forest island airfield
for n in "$@"; do $B -b --factory-startup --python-exit-code 1 --python "$n.py" 2>&1 | grep -v -E '^(Blender |Read |$)' ; done
