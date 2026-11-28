#!/bin/sh

if claude_path=$(command -v claude) && [ -x "$claude_path" ]; then
  exec run-s "$@"
fi
exec npm exec --yes --package=@anthropic-ai/claude-code@2.1.305 -- run-s "$@"
