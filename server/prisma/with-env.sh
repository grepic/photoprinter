#!/bin/sh
# Runs a command with the repository's .env loaded (variables already set win).
for f in ../.env .env; do
  if [ -f "$f" ]; then
    while IFS= read -r line || [ -n "$line" ]; do
      case "$line" in ''|\#*) continue ;; esac
      key=${line%%=*}
      eval "isset=\${$key+x}"
      [ -z "$isset" ] && export "$line"
    done < "$f"
  fi
done
exec "$@"
