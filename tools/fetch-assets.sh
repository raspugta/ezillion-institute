#!/usr/bin/env bash
# Fetches the CC0 / OFL assets used by the site.
#   Poly Haven (CC0):  studio_small_09 HDRI, marble_bust_01 model
#   Google Fonts (OFL): Archivo Black (used by Blender to build the 3D letters)
set -euo pipefail
cd "$(dirname "$0")/.."
A=public/assets
PH=https://dl.polyhaven.org/file/ph-assets

mkdir -p "$A/hdri" "$A/models/bust/textures" tools/fonts
curl -fsSL -o "$A/hdri/studio_small_09.hdr" "$PH/HDRIs/hdr/1k/studio_small_09_1k.hdr"
# half size: it only lights the scene, and is a third of the download
blender -b --factory-startup --python-expr "
import bpy
i = bpy.data.images.load('$PWD/$A/hdri/studio_small_09.hdr')
i.scale(512, 256)
i.filepath_raw = i.filepath
i.file_format = 'HDR'
i.save()"
curl -fsSL -o "$A/models/bust/marble_bust_01_1k.gltf" "$PH/Models/gltf/1k/marble_bust_01/marble_bust_01_1k.gltf"
curl -fsSL -o "$A/models/bust/marble_bust_01.bin"     "$PH/Models/gltf/8k/marble_bust_01/marble_bust_01.bin"
for t in diff nor_gl rough; do
  curl -fsSL -o "$A/models/bust/textures/marble_bust_01_${t}_1k.jpg" "$PH/Models/jpg/1k/marble_bust_01/marble_bust_01_${t}_1k.jpg"
done
curl -fsSL -o tools/fonts/ArchivoBlack-Regular.ttf \
  "https://github.com/google/fonts/raw/main/ofl/archivoblack/ArchivoBlack-Regular.ttf"
echo "assets ok"
