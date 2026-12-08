#!/bin/sh
# Print the language spec (docs/spec.md): the whole vocabulary in about 1,000 tokens. Long form: docs/for-agents.md.
cat "$(dirname "$0")/../docs/spec.md"
