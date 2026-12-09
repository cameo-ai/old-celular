#!/usr/bin/env bash
# Desinstala SmartPanel Server. Con --purge borra también configuración y datos.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Ejecuta con sudo: sudo ./uninstall.sh [--purge]"; exit 1; }

systemctl disable --now smartpanel 2>/dev/null || true
rm -f /etc/systemd/system/smartpanel.service
systemctl daemon-reload
rm -rf /opt/smartpanel

if [ "${1:-}" = "--purge" ]; then
  rm -rf /etc/smartpanel /var/lib/smartpanel
  userdel smartpanel 2>/dev/null || true
  echo "SmartPanel eliminado por completo."
else
  echo "SmartPanel desinstalado. Se conservan /etc/smartpanel y /var/lib/smartpanel (usa --purge para borrarlos)."
fi
