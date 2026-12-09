#!/usr/bin/env bash
set -euo pipefail

# Run from an empty build directory in MSYS2 after loading the x64 MSVC environment.
# The source directory is the unmodified FFmpeg 9.1 release archive.
source_dir=${1:?Pass the extracted FFmpeg source directory}
jobs=${2:?Pass the number of parallel build jobs}
make_command=${3:-make}

msvc=$(cygpath -u "$(command -v cl.exe)")
make_command=$(cygpath -u "$(command -v "$make_command")")
export PATH="${msvc%/*}:${make_command%/*}:$PATH"
if ! command -v cmp >/dev/null; then
    printf 'Install the MSYS2 diffutils package, which provides cmp.\n' >&2
    exit 1
fi

"$source_dir/configure" \
    --toolchain=msvc \
    --arch=x86_64 \
    --ld=link.exe \
    --disable-autodetect \
    --disable-everything \
    --disable-network \
    --disable-doc \
    --disable-debug \
    --disable-avdevice \
    --disable-ffplay \
    --disable-ffprobe \
    --disable-x86asm \
    --enable-version3 \
    --enable-protocol=file,pipe \
    --enable-demuxer=aac,ac3,aiff,amr,ape,asf,au,avi,caf,dsf,eac3,flac,iff,loas,matroska,mov,mp3,mpc,mpc8,mpegts,ogg,tak,tta,w64,wav,wv \
    --enable-decoder='aac*,ac3*,adpcm_*,alac,amrnb,amrwb,ape,dca,dsd_*,eac3,flac,gsm*,mp1*,mp2*,mp3*,mpc*,opus,pcm_*,speex,tak,truehd,tta,vorbis,wavpack,wma*' \
    --enable-parser=aac,aac_latm,ac3,flac,mpegaudio,opus,vorbis \
    --enable-filter=aresample \
    --enable-muxer=pcm_f32le \
    --enable-encoder=pcm_f32le

"$make_command" -j "$jobs" ffmpeg.exe
