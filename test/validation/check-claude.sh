#!/bin/sh
set -e

if [ "${1-}" = --version ]; then
  uname -sm
  command -v claude
  exec claude "$@"
fi

if [ -x "$(command -v claude)" ]; then
  exec run-s "$@"
fi
exec pnpm dlx --package=@anthropic-ai/claude-code@catalog: run-s "$@"
