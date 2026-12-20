#!/bin/sh
# Normalize the whole mix to -16 LUFS / -1.5 dBTP (two-pass, linear gain where possible) and encode AAC.
set -e
cd "$(dirname "$0")/.."
M=$(ffmpeg -hide_banner -nostdin -i assets/mix-raw.wav -af loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$M" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -hide_banner -nostdin -v error -y -i assets/mix-raw.wav -af "loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" -ac 2 -c:a aac -b:a 192k -t 148.4333 assets/sound.m4a
ffmpeg -hide_banner -nostdin -i assets/sound.m4a -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary/,$p' | grep -E "I:|Peak:|LRA:"
ffprobe -v error -show_entries stream=codec_name,duration,sample_rate,channels -of default=nw=1 assets/sound.m4a
