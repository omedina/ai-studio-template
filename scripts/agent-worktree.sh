#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 3 ]; then
  echo "Usage: ./scripts/agent-worktree.sh <tool> <issue-number> <short-slug>"
  exit 1
fi

TOOL="$1"
ISSUE="$2"
SLUG="$3"
BRANCH="agent/${TOOL}/${ISSUE}-${SLUG}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
WORKTREE_DIR="$(dirname "$REPO_ROOT")/$(basename "$REPO_ROOT")-wt-${ISSUE}-${SLUG}"

git fetch origin main --quiet
git worktree add -b "$BRANCH" "$WORKTREE_DIR" origin/main
echo "Created isolated worktree at: $WORKTREE_DIR (branch: $BRANCH)"
