#!/usr/bin/env bash
# Prints screenshots from career-layout/ as GitHub notes, so they can be read through the API without the artifact download.
# A note keeps 4 KB of text: each picture becomes a half-size grey JPEG, base64, in 3,900-character pieces (title "shot NAME i/n").
set -u
for name in "$@"; do
  file="career-layout/$name.jpg"
  [ -f "$file" ] || continue
  data=$(python3 -c 'import io, sys, base64; from PIL import Image
im = Image.open(sys.argv[1]); im = im.resize((im.width // 2, im.height // 2)).convert("L"); out = io.BytesIO(); im.save(out, "JPEG", quality=30)
print(base64.b64encode(out.getvalue()).decode())' "$file")
  pieces=$(( (${#data} + 3899) / 3900 ))
  for ((i = 0; i < pieces; i++)); do
    echo "::notice title=shot $name $((i + 1))/$pieces::${data:i*3900:3900}"
  done
done
