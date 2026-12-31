#!/bin/sh
# The code graph (graphify): look a thing up without opening files.
#
#   sh scripts/graph.sh          install the tool if this machine lacks it, then build or refresh the graph
#   graphify def starsFor        where it is defined
#   graphify callers starsFor    everything that calls it, checked against rg
#   graphify outline components/home/Today.tsx
#   graphify query "how does a recording get its score"
#
# It reads code only (tree-sitter), on this machine, with no model and no key. Cold it takes
# about 15 seconds, warm about 7. What it writes, graphify-out/, is never committed: the graph
# is one line of 16 MB, and two branches that both rebuilt it would clash on every pull request.
# What it leaves out is .graphifyignore.
#
# The version is pinned, so a new release is only ever taken on purpose: raise it here.
set -e
VERSION=0.9.139
cd "$(dirname "$0")/.."

if ! command -v graphify >/dev/null 2>&1; then
  PATH="$HOME/.local/bin:$PATH"
fi
if ! command -v graphify >/dev/null 2>&1; then
  if command -v uv >/dev/null 2>&1; then
    uv tool install -q "graphifyy[sql]==$VERSION"
  elif command -v pipx >/dev/null 2>&1; then
    pipx install "graphifyy[sql]==$VERSION"
  else
    echo "graph.sh: needs uv or pipx to install graphify (https://docs.astral.sh/uv/)" >&2
    exit 1
  fi
fi

# No picture of the graph: nobody opens it, and it is a second of every build.
out=$(GRAPHIFY_VIZ_NODE_LIMIT=0 graphify update . 2>&1) || { echo "$out" >&2; exit 1; }
echo "$out" | grep -E "Rebuilt|left untouched" || echo "$out" | tail -n 2
