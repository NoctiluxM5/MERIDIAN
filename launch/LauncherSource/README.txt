MERIDIAN FULL 1.6.0-dev  /  Windows x64 launcher  /  Apache-2.0

Source for the native bootstrap. Build from this directory with a MinGW-w64 x64 toolchain.
The .rc provides equivalent Windows resources. Compilers and linkers can produce different binary layouts.

x86_64-w64-mingw32-windres meridian.rc -O coff -o metadata.o
x86_64-w64-mingw32-gcc -Os -std=c11 -ffreestanding -fno-builtin -fno-stack-protector -nostdlib -mwindows -Wl,--entry,MeridianStart -o MERIDIAN.exe meridian.c metadata.o -lkernel32 -luser32

Place the resulting GUI executable next to the runtime folder. No installation is needed.
The application source, including the preferences and renderer, is under app/ in this checkout and runtime/resources/app in the portable layout.
