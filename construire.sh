#!/usr/bin/env bash
# Lance les tests puis fabrique dist/CasseRayon.exe (Windows 64 bits, un seul fichier, rien à installer).
set -euo pipefail; cd "$(dirname "$0")"
node --test tests/*.test.js >/dev/null && echo "tests : ok"
"${DOTNET:-$HOME/.dotnet-sdk/dotnet}" publish exe/CasseRayon.csproj -c Release -r win-x64 -o dist --nologo -v q
ls -lh dist; sha256sum dist/CasseRayon.exe
