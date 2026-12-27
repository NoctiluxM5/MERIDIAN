MERIDIAN  /  Windows x64 launcher  /  Apache-2.0

From the repository root, install the locked dependencies with
npm --prefix app ci --ignore-scripts
and put MinGW-w64 x64 gcc and windres on PATH (x86_64-w64-mingw32- prefix
when cross-compiling). Python 3.10+ is required.

python tools/package.py BASE.zip --preview
python tools/verify.py dist/MERIDIAN-1.6.0-dev-PREVIEW-win-x64.zip

Use the verified Windows base ZIP specified in the preview workflow.
Omit --preview for a checkout with a stable X.Y.Z version. Development
versions must end in -dev. Neither command publishes or installs anything.

The .rc and .manifest are templates. tools/windows_version.py checks the
app and lockfile versions, fills in the Windows resources and compiles
meridian.c with the app icon in a temporary directory. The GUI executable
belongs next to runtime and Tools. Only launch MERIDIAN.exe from the root
of the fully extracted package.
