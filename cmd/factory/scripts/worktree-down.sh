#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: factory down <branch-name> [--force]

Safely remove the synchronized worktrees at ./worktrees/<branch-name>/<slot>
and prune stale git worktree metadata in each repository. Idempotent.
EOF
}

die() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

BRANCH=""
FORCE=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --force)
      FORCE=1
      ;;
    -*)
      die "unknown option: $1"
      ;;
    *)
      if [[ -n "$BRANCH" ]]; then
        die "unexpected extra argument: $1"
      fi
      BRANCH="$1"
      ;;
  esac
  shift
done

if [[ -z "$BRANCH" ]]; then
  usage >&2
  exit 1
fi

git check-ref-format --branch "$BRANCH" >/dev/null 2>&1 || die "invalid git branch name: '$BRANCH'"

FACTORY_ROOT="${FACTORY_ROOT:?run this through: factory down <branch>}"
mapfile -t SLOTS <<<"${FACTORY_REPOS:?no repos are configured in factory.json}"

is_registered_worktree() {
  local repo_dir="$1"
  local target_canon="$2"
  local wt_path="" line=""

  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" == "worktree "* ]]; then
      wt_path="$(realpath -m "${line#worktree }")"
      if [[ "$wt_path" == "$target_canon" ]]; then
        return 0
      fi
    fi
  done < <(git -C "$repo_dir" worktree list --porcelain)
  return 1
}

for entry in "${SLOTS[@]}"; do
  slot="${entry%%:*}"
  repo_dir="${entry#*:}"
  repo_name="$(basename "$repo_dir")"
  target_dir="$FACTORY_ROOT/worktrees/$BRANCH/$slot"
  target_canon="$(realpath -m "$target_dir")"

  if [[ -d "$repo_dir" ]] && git -C "$repo_dir" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    if is_registered_worktree "$repo_dir" "$target_canon"; then
      if [[ $FORCE -eq 1 ]]; then
        git -C "$repo_dir" worktree remove --force "$target_dir"
      else
        git -C "$repo_dir" worktree remove "$target_dir"
      fi
      printf '[remove] %-3s (%s) removed %s\n' "$slot" "$repo_name" "$target_dir"
    elif [[ -e "$target_dir" ]]; then
      if [[ $FORCE -eq 1 ]]; then
        rm -rf -- "$target_dir"
        printf '[remove] %-3s (%s) force-removed untracked directory %s\n' "$slot" "$repo_name" "$target_dir"
      else
        die "$target_dir exists but is not a registered worktree of $repo_name (pass --force to remove)"
      fi
    else
      printf '[skip]   %-3s (%s) no worktree at %s\n' "$slot" "$repo_name" "$target_dir"
    fi

    git -C "$repo_dir" worktree prune
    printf '[prune]  %-3s (%s) pruned stale worktree metadata\n' "$slot" "$repo_name"
  else
    printf '[warn]   %-3s (%s) is not a git repository; skipping\n' "$slot" "$repo_name" >&2
  fi
done

# Clean up empty branch directory and empty parent namespace dirs without deleting worktrees/.
worktrees_root="$FACTORY_ROOT/worktrees"
dir="$worktrees_root/$BRANCH"
while [[ "$dir" != "$worktrees_root" && "$dir" != "/" ]]; do
  if [[ -d "$dir" ]]; then
    rmdir "$dir" 2>/dev/null || break
  fi
  dir="$(dirname "$dir")"
done

printf '\nDone cleaning up worktrees for branch %s.\n' "$BRANCH"
