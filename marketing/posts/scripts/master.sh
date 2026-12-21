#!/bin/sh
# Master a Remotion render for social: the mix to -14 LUFS integrated with
# true peaks at or below -1.5 dBTP (two-pass ffmpeg loudnorm, linear when
# the peaks allow it), the picture copied untouched. Prints the result.
#
#   sh scripts/master.sh out/raw-now.mp4 out/ethos-now.mp4 [gain dB]
#
# The optional gain (dB, 0 if unset) is added after loudnorm, for a post whose
# peaks hold its linear gain under -14 LUFS (h02, hook review 2: -14.6 LUFS
# at -2.1 dBTP, so +0.5 dB lands it near -14.1 at about -1.6 dBTP; render.mjs
# MASTER_GAIN). Every other post passes nothing and is mastered as before.
set -eu
IN="$1"
OUT="$2"
GAIN="${3:-0}"
I=-14
# -2.5 into the AAC encoder so the file itself measures -1.5 dBTP or under:
# the encode adds up to about 0.8 dB of true peak (-2.2 gave d02 -1.4,
# posts review 2, L8; marketing/posts README).
TP=-2.5
LRA=11

# Pass 1: measure.
STATS=$(ffmpeg -hide_banner -nostats -i "$IN" -map 0:a:0 \
  -af "loudnorm=I=$I:TP=$TP:LRA=$LRA:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
get() { printf '%s' "$STATS" | sed -n "s/.*\"$1\" : \"\\([^\"]*\\)\".*/\\1/p"; }

# Pass 2: apply with the measured values, 48 kHz AAC, video stream copied.
ffmpeg -hide_banner -loglevel error -y -i "$IN" -map 0:v:0 -map 0:a:0 -c:v copy \
  -af "loudnorm=I=$I:TP=$TP:LRA=$LRA:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true,volume=${GAIN}dB,aresample=48000" \
  -c:a aac -b:a 192k -movflags +faststart "$OUT"

# Report what came out.
ffmpeg -hide_banner -nostats -i "$OUT" -map 0:a:0 -af ebur128=peak=true -f null - 2>&1 \
  | sed -n '/Summary:/,$p' | grep -E 'I:|LRA:|Peak:' | sed "s|^|$OUT |"
