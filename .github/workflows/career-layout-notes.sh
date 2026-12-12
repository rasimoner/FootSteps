#!/usr/bin/env bash
# Prints screenshots from career-layout/ as GitHub notes, so they can be read through the API without the artifact download.
# A note keeps 4 KB of text: each picture becomes a half-size grey JPEG, base64, in 3,900-character pieces (title "shot NAME i/n").
set -u
for name in "$@"; do
  file="career-layout/$name.jpg"
  [ -f "$file" ] || continue
  data=$(convert "$file" -resize 50% -colorspace Gray -quality 30 jpg:- | base64 -w0)
  pieces=$(( (${#data} + 3899) / 3900 ))
  for ((i = 0; i < pieces; i++)); do
    echo "::notice title=shot $name $((i + 1))/$pieces::${data:i*3900:3900}"
  done
done
