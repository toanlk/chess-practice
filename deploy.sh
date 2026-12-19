#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

# GitHub Pages publishes automatically from main after a push.
if [[ $(git branch --show-current) != main ]]; then
  printf '%s\n' 'Chạy deploy.sh trên nhánh main để xuất bản lên GitHub Pages.' >&2
  exit 1
fi

# The commit helper is defined in the interactive Zsh configuration.
exec zsh -ic 'commit "$@"' deploy.sh "$@"
