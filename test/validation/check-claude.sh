#!/bin/sh

if [ -x "$(command -v claude)" ]; then
  exec run-s "$@"
fi
exec pnpm dlx --package=@anthropic-ai/claude-code@catalog: run-s "$@"
