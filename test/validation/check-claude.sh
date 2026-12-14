#!/bin/sh

if claude_path=$(command -v claude) && [ -x "$claude_path" ]; then
  exec run-s "$@"
fi
exec pnpm dlx --package=@anthropic-ai/claude-code@catalog: run-s "$@"
