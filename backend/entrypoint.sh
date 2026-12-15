#!/bin/sh
set -e

# Migraciones y estáticos (solo backend web; worker/beat pueden saltarlo)
if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
  python manage.py migrate --noinput
  python manage.py collectstatic --noinput
fi

# Si se pasan argumentos (worker/beat), ejecutarlos tal cual
if [ "$#" -gt 0 ]; then
  exec "$@"
fi

# Backend HTTP: bind explícito en todas las interfaces (evita default 127.0.0.1)
WORKERS="${GUNICORN_WORKERS:-3}"
exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:8000" \
  --workers "$WORKERS" \
  --timeout 120 \
  --access-logfile - \
  --error-logfile -
