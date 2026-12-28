# iPhone build

The IPA targets arm64 iPhones running iOS 16 or newer. Import it into a sideloading tool such as AltStore or Sideloadly to sign and install it with your Apple account. Allow location during gameplay. Step counting uses Motion & Fitness permission.

## Rebuild

Run npm ci and the Gradle :app:vendor task from the repository root. Install Python 3, then run `python ios/build.py` from that directory.

On macOS the script uses Xcode and the iPhoneOS SDK. The Windows build uses Rust stable installed by rustup for its Mach-O linker, plus the Python packages ziglang==0.14.1 and lief==1.0.0. Windows uses a minimal set of Objective-C declarations and generates link stubs from imports. No framework binaries are included. Verify on a device before distribution.

The WebView loads a local bundle. The bridge handles the game server and offline map JSON, location, and pedometer updates. For a device test, create and rejoin a multiplayer room, load a boundary, check GPS with the screen locked during a hiding turn, confirm tracking stops after the turn, and test photos and step counting.

## GitHub releases

After publishing the Android release, CI calls the iPhone workflow on macOS. It uses the tagged game and the matching APK vendor files, then checks the ad hoc signature after unpacking the IPA. The workflow adds Desynchronosis.ipa and its SHA-256 checksum to the same release. The signature has no Apple provisioning profile. Each user signs with their own account when sideloading.

To backfill a missing IPA, run the iPhone workflow from main with an existing tag such as v0.9.4. Existing release assets are protected against replacement.
