#!/bin/bash
# Double-clickable macOS entry point: runs setup.sh in Terminal.
exec bash "$(cd "$(dirname "$0")" && pwd)/setup.sh"
