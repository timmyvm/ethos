"""
The iPhone app's pictures (DECISIONS #570), cut from the brand art the
web already ships, never from anyone else's.

  native/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png
      1024 square, opaque: the Home Screen icon's own picture (the 3D
      Demos face on sky, scripts/make-icons.py `tile`, the framing of
      public/apple-touch-icon.png), at the one size Xcode asks for now.
      iOS rounds the corners itself, so none are cut here.
  native/ios/App/App/Assets.xcassets/SplashFace.imageset/
      the web splash's face (public/splash-demos.webp, 384 square for
      128pt) at 1x, 2x and 3x, for the native launch screen
      (native/ios/App/App/Base.lproj/LaunchScreen.storyboard), which puts
      it where components/Splash.tsx does so the hand-over does not move.
  native/www/demos.webp
      the same face for the offline page (native/www/index.html).

The asset catalogs' Contents.json files sit beside these, written by
hand. scripts/ios-setup.mjs copies the whole native/ios tree into the
generated ios/ project.

    pip install pillow numpy
    python3 scripts/make-ios-assets.py
"""

import importlib.util
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "native/ios/App/App/Assets.xcassets"


def make_icons_module():
    """scripts/make-icons.py, imported for its tile(), without writing its files."""
    spec = importlib.util.spec_from_file_location("make_icons", ROOT / "scripts/make-icons.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main():
    icons = make_icons_module()

    # The icon: make-icons.py's home-screen framing at 1024, flattened.
    # Its paths are relative to the repo, as that script is run from there.
    import os

    os.chdir(ROOT)
    full = icons.tile(1024, 0.76, 0.117).convert("RGB")
    icon_dir = CATALOG / "AppIcon.appiconset"
    icon_dir.mkdir(parents=True, exist_ok=True)
    full.save(icon_dir / "AppIcon-512@2x.png", optimize=True)

    # The launch face: the web splash's own file, at each scale.
    face = Image.open(ROOT / "public/splash-demos.webp").convert("RGBA")
    face_dir = CATALOG / "SplashFace.imageset"
    face_dir.mkdir(parents=True, exist_ok=True)
    for scale, name in ((1, "splash-face.png"), (2, "splash-face@2x.png"), (3, "splash-face@3x.png")):
        face.resize((128 * scale, 128 * scale), Image.LANCZOS).save(face_dir / name, optimize=True)

    # The offline page's face: the same file, as it is.
    shutil.copyfile(ROOT / "public/splash-demos.webp", ROOT / "native/www/demos.webp")
    print("iOS icon, launch face and offline face written")


if __name__ == "__main__":
    main()
