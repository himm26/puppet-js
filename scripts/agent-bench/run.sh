#!/bin/sh
# The agent benchmark: one command. First the oracles are tested against known scenes (no agent), then fresh Sonnet 5.5 agents
# do the tasks in each condition and the results go to .scratch/agent-interface/bench/<label>.md.
# usage: scripts/agent-bench/run.sh [--cond a,b] [--tasks 01-walk-sit,...] [--parallel 4] [--label baseline] [--out DIR]
#        scripts/agent-bench/run.sh selftest      only the oracle self-test (also run by scripts/check.sh)
# Needs the `claude` CLI on the path (it starts the agents with --model claude-sonnet-5-5).
set -e
cd "$(dirname "$0")/../.."
node scripts/agent-bench/selftest.mjs
[ "$1" = selftest ] && exit 0
exec node scripts/agent-bench/run.mjs "$@"
