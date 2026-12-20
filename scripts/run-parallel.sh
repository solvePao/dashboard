#!/usr/bin/env bash
set -Eeuo pipefail

max_parallel=2
commands=("$@")
pids=()
next_command=0

if (( ${#commands[@]} == 0 )); then
  exit 0
fi

start_next() {
  bash -c "exec ${commands[$next_command]}" &
  pids+=("$!")
  next_command=$((next_command + 1))
}

stop_running() {
  local pid
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  for pid in "${pids[@]}"; do
    wait "$pid" 2>/dev/null || true
  done
}

while (( next_command < ${#commands[@]} && ${#pids[@]} < max_parallel )); do
  start_next
done

while (( ${#pids[@]} > 0 )); do
  if wait -n -p finished_pid "${pids[@]}"; then
    remaining_pids=()
    for pid in "${pids[@]}"; do
      if [[ "$pid" != "$finished_pid" ]]; then
        remaining_pids+=("$pid")
      fi
    done
    pids=("${remaining_pids[@]}")

    if (( next_command < ${#commands[@]} )); then
      start_next
    fi
  else
    status=$?
    stop_running
    exit "$status"
  fi
done
