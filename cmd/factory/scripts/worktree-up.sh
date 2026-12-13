#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: factory up <branch-name>

Create synchronized git worktrees for every repository in factory.json under:
  ./worktrees/<branch-name>/<slot>

Every repository must sit on main and is fast-forwarded to origin/main
first; if that fails, nothing is created. If <branch-name> does not exist
locally or on origin, a new branch is created from the updated main.
Re-running is idempotent and reports a branch that is behind main.
EOF
}

die() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

if [[ $# -ne 1 ]]; then
  usage >&2
  exit 1
fi

case "$1" in
  -h|--help)
    usage
    exit 0
    ;;
  -*)
    die "unknown option: $1"
    ;;
esac

BRANCH="$1"
git check-ref-format --branch "$BRANCH" >/dev/null 2>&1 || die "invalid git branch name: '$BRANCH'"

FACTORY_ROOT="${FACTORY_ROOT:?run this through: factory up <branch>}"
mapfile -t SLOTS <<<"${FACTORY_REPOS:?no repos are configured in factory.json}"

declare -A SLOT_STATE=()

# Inspect registered worktrees for <repo_dir>, setting:
#   REGISTERED_BRANCH_AT_TARGET (branch ref or "(detached)" if target is registered, else "")
#   CHECKED_OUT_BRANCH_PATH (path where refs/heads/$BRANCH is already checked out, else "")
inspect_repo_worktrees() {
  local repo_dir="$1"
  local target_canon="$2"
  local want_ref="refs/heads/$BRANCH"

  REGISTERED_BRANCH_AT_TARGET=""
  CHECKED_OUT_BRANCH_PATH=""

  local wt_path="" wt_branch="" wt_detached=0 line=""
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ -z "$line" ]]; then
      if [[ -n "$wt_path" ]]; then
        local wt_canon
        wt_canon="$(realpath -m "$wt_path")"
        if [[ "$wt_canon" == "$target_canon" ]]; then
          REGISTERED_BRANCH_AT_TARGET="${wt_branch:-$([[ $wt_detached -eq 1 ]] && echo "(detached)" || echo "(unknown)")}"
        fi
        if [[ "$wt_branch" == "$want_ref" ]]; then
          CHECKED_OUT_BRANCH_PATH="$wt_canon"
        fi
      fi
      wt_path=""
      wt_branch=""
      wt_detached=0
      continue
    fi
    case "$line" in
      "worktree "*) wt_path="${line#worktree }" ;;
      "branch "*)   wt_branch="${line#branch }" ;;
      "detached")   wt_detached=1 ;;
    esac
  done < <(git -C "$repo_dir" worktree list --porcelain; printf '\n')
}

# Pre-flight all repos before mutating anything.
for entry in "${SLOTS[@]}"; do
  slot="${entry%%:*}"
  repo_dir="${entry#*:}"
  repo_name="$(basename "$repo_dir")"
  target_dir="$FACTORY_ROOT/worktrees/$BRANCH/$slot"
  target_canon="$(realpath -m "$target_dir")"

  [[ -d "$repo_dir" ]] || die "missing repository: $repo_dir"
  git -C "$repo_dir" rev-parse --is-inside-work-tree >/dev/null 2>&1 || \
    die "$repo_dir is not a git repository"
  git -C "$repo_dir" rev-parse --verify HEAD >/dev/null 2>&1 || \
    die "$repo_dir has no commits (HEAD is unborn); create an initial commit first"
  [[ "$(git -C "$repo_dir" branch --show-current)" == "main" ]] || \
    die "$repo_dir is not on main; run 'git -C $repo_dir switch main' first"
  git -C "$repo_dir" fetch --quiet origin && git -C "$repo_dir" merge --quiet --ff-only origin/main || \
    die "cannot fast-forward main to origin/main in $repo_dir; a story must start from the latest main"

  inspect_repo_worktrees "$repo_dir" "$target_canon"

  if [[ -e "$target_dir" ]]; then
    if [[ "$REGISTERED_BRANCH_AT_TARGET" == "refs/heads/$BRANCH" ]]; then
      SLOT_STATE["$slot"]="skip"
    elif [[ -n "$REGISTERED_BRANCH_AT_TARGET" ]]; then
      die "worktree path already exists on $REGISTERED_BRANCH_AT_TARGET: $target_dir"
    else
      die "path already exists and is not a registered worktree of $repo_name: $target_dir"
    fi
  else
    if [[ -n "$CHECKED_OUT_BRANCH_PATH" ]]; then
      die "branch '$BRANCH' is already checked out in $repo_name at: $CHECKED_OUT_BRANCH_PATH"
    fi
    SLOT_STATE["$slot"]="create"
  fi
done

mkdir -p "$FACTORY_ROOT/worktrees/$BRANCH"

for entry in "${SLOTS[@]}"; do
  slot="${entry%%:*}"
  repo_dir="${entry#*:}"
  repo_name="$(basename "$repo_dir")"
  target_dir="$FACTORY_ROOT/worktrees/$BRANCH/$slot"

  if [[ "${SLOT_STATE[$slot]}" == "skip" ]]; then
    printf '[ok]     %-3s (%s) already ready at %s\n' "$slot" "$repo_name" "$target_dir"
    continue
  fi

  if git -C "$repo_dir" show-ref --verify --quiet "refs/heads/$BRANCH"; then
    git -C "$repo_dir" worktree add "$target_dir" "$BRANCH"
  elif git -C "$repo_dir" show-ref --verify --quiet "refs/remotes/origin/$BRANCH"; then
    git -C "$repo_dir" worktree add --track -b "$BRANCH" "$target_dir" "origin/$BRANCH"
  else
    git -C "$repo_dir" worktree add -b "$BRANCH" "$target_dir" main
  fi

  printf '[create] %-3s (%s) -> %s\n' "$slot" "$repo_name" "$target_dir"
done

printf '\nSynchronized worktrees ready for branch %s:\n' "$BRANCH"
for entry in "${SLOTS[@]}"; do
  slot="${entry%%:*}"
  target_dir="$FACTORY_ROOT/worktrees/$BRANCH/$slot"
  printf '  %s: %s\n' "$slot" "$target_dir"
  behind="$(git -C "$target_dir" rev-list --count HEAD..main)"
  if [[ "$behind" -gt 0 ]]; then
    printf '  warning: %s is %s commit(s) behind main; rebase it before writing code\n' "$slot" "$behind" >&2
  fi
done
