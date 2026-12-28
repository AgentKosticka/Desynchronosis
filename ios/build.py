"""Run from the repository root after Gradle vendor and npm ci."""
import hashlib, os, re, plistlib, shutil, subprocess, sys, zipfile
from pathlib import Path

name = "Desynchronosis"
out = Path("build/iphone")
app = out / "Payload" / (name + ".app")
assets = Path("app/src/main/assets")
www = app / "www"
version = os.environ.get("IOS_VERSION", "0.9.4")
if not re.fullmatch(r"[0-9]+[.][0-9]+[.][0-9]+", version):
    raise ValueError("Invalid iOS version")
sign = os.environ.get("IOS_ADHOC") == "1"
if app.exists():
    shutil.rmtree(app)
app.mkdir(parents=True)
binary = app / name

def run(*args):
    subprocess.run(args, check=True)

if sys.platform == "darwin":
    run("xcrun","--sdk","iphoneos","clang","-arch","arm64","-miphoneos-version-min=16.0",
        "-D__APPLE_SDK__","-fobjc-arc","-Os","ios/main.m","-o",binary,
        *[arg for f in ("Foundation","UIKit","WebKit","CoreLocation","CoreMotion") for arg in ("-framework",f)])
else:
    import lief
    import ziglang
    obj = out / "game.o"
    run(Path(ziglang.__file__).parent/"zig.exe","clang","-target","arm64-apple-ios16.0",
        "-fobjc-arc","-fblocks","-Os","-c","ios/main.m","-o",obj)
    # Generate link-only import libraries for the system frameworks on the phone.
    image = lief.parse(str(obj))
    imports = {"libSystem":["dyld_stub_binder"]}
    for symbol in image.symbols:
        if symbol.value or not symbol.is_external:
            continue
        s = symbol.name
        if "$_" in s:
            lib = dict(UI="UIKit", NS="Foundation", WK="WebKit", CL="CoreLocation",
                       CM="CoreMotion")[s.split("$_")[1][:2]]
        elif s == "_UIApplicationMain":
            lib = "UIKit"
        elif "objc" in s:
            lib = "libobjc"
        elif "CFConstant" in s:
            lib = "CoreFoundation"
        else:
            lib = "libSystem"
        imports.setdefault(lib,[]).append(s)
    stubs = []
    for lib, symbols in imports.items():
        path = {"libSystem":"/usr/lib/libSystem.B.dylib","libobjc":"/usr/lib/libobjc.A.dylib"}.get(
            lib, f"/System/Library/Frameworks/{lib}.framework/{lib}")
        stub = out / (lib+".tbd")
        stub.write_text(f"""--- !tapi-tbd
tbd-version: 4
targets: [ arm64-ios ]
install-name: '{path}'
exports:
  - targets: [ arm64-ios ]
    symbols: [ {', '.join(symbols)} ]
...
""")
        stubs.append(stub)
    rust = next(Path.home().glob(".rustup/toolchains/stable-*"))
    linker = next(rust.glob("lib/rustlib/*/bin/rust-lld.exe"))
    run(linker,"-flavor","darwin","-arch","arm64","-platform_version","ios","16.0","18.0",
        "-no_adhoc_codesign","-o",binary,obj,*stubs)

shutil.copytree(assets,www,dirs_exist_ok=True,ignore=shutil.ignore_patterns("*.mjs"))
subprocess.run(["node","-e","require('esbuild').buildSync({entryPoints:['ios/bridge.js'],bundle:true,target:'safari16',outfile:'build/iphone/Payload/Desynchronosis.app/www/game.js'})"],check=True)
html = (assets/"index.html").read_text(encoding="utf8")
html = html[:html.index('<script type="module"')] + '<script src="game.js"></script>\n</html>'
(www/"index.html").write_text(html,encoding="utf8")
for scale in (2,3):
    shutil.copy(Path("ios") / f"Icon60@{scale}x.png", app)
info = dict(CFBundleName=name,CFBundleDisplayName=name,CFBundleExecutable=name,
    CFBundleIdentifier="city.switchyard.desynchronosis",CFBundlePackageType="APPL",
    CFBundleVersion=version,CFBundleShortVersionString=version,CFBundleInfoDictionaryVersion="6.0",
    CFBundleSupportedPlatforms=["iPhoneOS"],MinimumOSVersion="16.0",UIDeviceFamily=[1],
    LSRequiresIPhoneOS=True,UIRequiredDeviceCapabilities=["arm64"],UILaunchScreen={},
    CFBundleIcons=dict(CFBundlePrimaryIcon=dict(CFBundleIconFiles=["Icon60"])),
    UISupportedInterfaceOrientations=["UIInterfaceOrientationPortrait"],
    NSLocationWhenInUseUsageDescription="Check your position during play and locate nearby stops.",
    NSMotionUsageDescription="Count steps during walking challenges.",
    NSCameraUsageDescription="Take photos for game challenges.",
    NSPhotoLibraryUsageDescription="Choose a photo for a challenge.",
    UIBackgroundModes=["location"])
(app/"Info.plist").write_bytes(plistlib.dumps(info))
binary.chmod(0o755)
if sign:
    run("codesign","--force","--sign","-","--timestamp=none",app)
    run("codesign","--verify","--strict","--verbose=2",app)
    ipa = Path(name + ".ipa")
else:
    ipa = Path(f"{name}-{version}-unsigned.ipa")
with zipfile.ZipFile(ipa,"w",zipfile.ZIP_DEFLATED) as z:
    for file in app.rglob("*"):
        if file.is_file():
            entry = zipfile.ZipInfo.from_file(file,file.relative_to(out))
            entry.create_system = 3
            entry.external_attr = (0o100755 if file == binary else 0o100644) << 16
            z.writestr(entry,file.read_bytes(),zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(ipa) as z:
    assert z.testzip() is None
print(ipa,hashlib.sha256(ipa.read_bytes()).hexdigest())
