#!/usr/bin/env bash
# Runs the AI agent with automatic fallback between providers/models.
# When a provider hits its usage limit, the next one is tried. When all are
# exhausted, the script ends quietly – the next scheduled run continues after limits reset.
set -uo pipefail

PROVIDER="${PROVIDER:-claude}"
if [ "$PROVIDER" = "gemini" ]; then PROMPT="$(cat .github/agent/prompt-gemini.md)"; else PROMPT="$(cat .github/agent/prompt.md)"; fi
if [ -n "${AGENT_TASK:-}" ]; then
  PROMPT="$PROMPT

## Extra task from the owner (do this instead of the roadmap tasks)
$AGENT_TASK"
fi

LIMIT_RE='429|RESOURCE_EXHAUSTED|[Qq]uota|rate.?limit|usage limit|limit reached|exhausted|credit balance'
RUN_TIMEOUT="${AGENT_TIMEOUT:-32m}"
export GEMINI_CLI_TRUST_WORKSPACE=true

attempt() { # attempt <name> <command...>
  local name="$1"; shift
  echo "::group::Agent: $name"
  timeout "$RUN_TIMEOUT" "$@" 2>&1 | tee /tmp/agent-last.log
  local code=${PIPESTATUS[0]}
  echo "::endgroup::"
  if [ "$code" -eq 0 ] && [ -f .agent-commit-msg ]; then
    echo "✓ $name finished the task"; echo "$name" > /tmp/agent-used; return 0
  fi
  if grep -Eq "$LIMIT_RE" /tmp/agent-last.log; then
    echo "⚠ $name: usage limit reached – trying next"
  else
    echo "⚠ $name: failed (exit $code) – trying next"
  fi
  return 1
}

# Gemini with the owner's Google login (Gemini CLI OAuth, subscription limits) – secret GEMINI_OAUTH_CREDS.
gemini_oauth() {
  [ -n "${GEMINI_OAUTH_CREDS:-}" ] || return 1
  mkdir -p "$HOME/.gemini"
  printf '%s' "$GEMINI_OAUTH_CREDS" > "$HOME/.gemini/oauth_creds.json"
  chmod 600 "$HOME/.gemini/oauth_creds.json"
  printf '{"security":{"auth":{"selectedType":"oauth-personal"}}}' > "$HOME/.gemini/settings.json"
  # "auto" = let Gemini CLI pick the best model the subscription allows.
  for m in ${GEMINI_OAUTH_MODELS:-auto gemini-flash-latest}; do
    if [ "$m" = "auto" ]; then
      attempt "Gemini (subscription, auto)" env -u GEMINI_API_KEY GOOGLE_GENAI_USE_GCA=true gemini --approval-mode yolo -p "$PROMPT" && return 0
    else
      attempt "Gemini (subscription) $m" env -u GEMINI_API_KEY GOOGLE_GENAI_USE_GCA=true gemini -m "$m" --approval-mode yolo -p "$PROMPT" && return 0
    fi
  done
  return 1
}

if [ "$PROVIDER" = "gemini" ]; then
  gemini_oauth && exit 0
  echo "Gemini subscription run unavailable or limited – ending quietly."
  echo "none" > /tmp/agent-used
  git reset -q --hard HEAD && git clean -fdq
  exit 0
fi

if [ -z "${GEMINI_API_KEY:-}${CLAUDE_CODE_OAUTH_TOKEN:-}${ANTHROPIC_API_KEY:-}${OPENAI_API_KEY:-}" ]; then
  echo "::warning::No API keys configured. Add GEMINI_API_KEY in Settings → Secrets and variables → Actions."
  exit 0
fi

# 1) Claude Code (optional, preferred when available): secret CLAUDE_CODE_OAUTH_TOKEN
#    (Claude Pro/Max plan, `claude setup-token`) or ANTHROPIC_API_KEY. Model via repo variable CLAUDE_MODEL (default sonnet).
if [ -n "${CLAUDE_CODE_OAUTH_TOKEN:-}${ANTHROPIC_API_KEY:-}" ]; then
  attempt "Claude ${CLAUDE_MODEL:-sonnet}" npx -y @anthropic-ai/claude-code -p "$PROMPT" --model "${CLAUDE_MODEL:-sonnet}" --dangerously-skip-permissions --max-turns 100 && exit 0
fi

# 2) Gemini subscription first, then the free API key. NOTE: the free tier allows only ~20 requests/day per model – enough for wallpaper
#    descriptions, but usually not for coding work. Enable billing in AI Studio for real use.
gemini_oauth && exit 0
if [ -n "${GEMINI_API_KEY:-}" ]; then
  for m in ${GEMINI_MODELS:-gemini-pro-latest gemini-flash-latest}; do
    attempt "Gemini $m" gemini -m "$m" --approval-mode yolo -p "$PROMPT" && exit 0
  done
fi

# 3) OpenAI Codex (optional): secret OPENAI_API_KEY.
if [ -n "${OPENAI_API_KEY:-}" ]; then
  export CODEX_API_KEY="$OPENAI_API_KEY"
  attempt "Codex" npx -y @openai/codex exec --full-auto --skip-git-repo-check "$PROMPT" && exit 0
fi

echo "All providers exhausted or unavailable – will retry on the next scheduled run."
echo "none" > /tmp/agent-used
# discard half-finished work from interrupted attempts
git reset -q --hard HEAD && git clean -fdq
exit 0
