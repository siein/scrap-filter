#!/usr/bin/env bash
# Creates or updates the repository labels defined in .github/labels.yml.
# Usage: ./scripts/sync-labels.sh   (run from the repo root, logged in with `gh auth login`)
set -euo pipefail

command -v gh >/dev/null || { echo "Install the GitHub CLI first: https://cli.github.com" >&2; exit 1; }

name="" color="" desc=""
flush() {
  [ -n "$name" ] && gh label create "$name" --color "$color" --description "$desc" --force
  name="" color="" desc=""
}

while IFS= read -r line; do
  case "$line" in
    "- name: "*) flush; name="${line#- name: }" ;;
    "  color: "*) color="${line#  color: }" ;;
    "  description: "*) desc="${line#  description: }" ;;
  esac
done < .github/labels.yml
flush
