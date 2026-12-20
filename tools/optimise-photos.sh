#!/bin/sh
# optimise-photos.sh - make web-sized copies of every photo in assets/photos/originals/
#   full/  : 2400px on the long edge, for the lightbox
#   thumb/ : 900px on the long edge, for the gallery grid
# Uses macOS's built-in `sips`, so nothing to install.
cd "$(dirname "$0")/../assets/photos" || exit 1
for f in originals/*.jpg originals/*.jpeg originals/*.JPG; do
  [ -e "$f" ] || continue
  name=$(basename "$f" | tr 'A-Z' 'a-z' | sed 's/\.jpeg$/.jpg/')
  sips -Z 2400 -s formatOptions 82 "$f" --out "full/$name"  >/dev/null
  sips -Z 900  -s formatOptions 75 "$f" --out "thumb/$name" >/dev/null
  echo "done: $name"
done
