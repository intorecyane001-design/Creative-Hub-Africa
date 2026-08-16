#!/usr/bin/env bash
# Restores the node_modules bind-mounts for creativehub-africa (backend) and
# its client (frontend) after a machine restart (bind mounts do not survive
# reboots).
#
# Why this exists: /home is a small (300 MB) filesystem while / (overlay) has
# ~3 GB free. Dependencies are installed under /opt/<project>-node_modules
# and bind-mounted at <project>/node_modules, so each project keeps a normal
# node_modules path while the big packages live on the roomy filesystem.
#
# If node_modules looks empty or `node` says "Cannot find module 'express'",
# or `vite` says "Cannot find module '@vitejs/plugin-react'",
# run:  sudo bash scripts/mount-node-modules.sh
set -euo pipefail

mount_one() {
  local project="$1"
  local store="$2"
  mkdir -p "$store" "$project/node_modules"
  if mountpoint -q "$project/node_modules"; then
    echo "already mounted: $project/node_modules"
    return 0
  fi
  mount --bind "$store" "$project/node_modules"
  echo "Mounted $store at $project/node_modules"
}

# Backend API (Express + Prisma)
mount_one "/home/team/shared/creativehub-africa" "/opt/creativehub-africa/node_modules"
# Buyer frontend (React + Vite + Tailwind)
mount_one "/home/team/shared/creativehub-africa/client" "/opt/creativehub-client-node_modules"
