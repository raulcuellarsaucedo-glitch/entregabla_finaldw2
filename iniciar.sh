#!/usr/bin/env bash
# Arranque simple de Luana Store:
#   ./iniciar.sh        compila y levanta la app en http://127.0.0.1:3001
#   ./iniciar.sh stop   detiene el backend
set -uo pipefail

cd "$(dirname "$0")" || exit 1

MODELO="${OLLAMA_MODEL:-qwen2.5-coder:1.5b}"
LOG_DIR="${TMPDIR:-/tmp}"
LOG_SERVER="$LOG_DIR/luana-store-server.log"
LOG_OLLAMA="$LOG_DIR/luana-store-ollama.log"

if [ "${1:-}" = "stop" ]; then
  if pkill -f "node server/index.js" 2>/dev/null; then
    echo "✔ Backend detenido."
  else
    echo "El backend no estaba corriendo."
  fi
  exit 0
fi

# 1) Ollama (solo necesario para el chat IA y las explicaciones)
if ! curl -s --max-time 2 http://127.0.0.1:11434/api/version >/dev/null 2>&1; then
  if command -v ollama >/dev/null 2>&1; then
    echo "→ Iniciando Ollama…"
    nohup ollama serve >"$LOG_OLLAMA" 2>&1 &
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      sleep 1
      curl -s --max-time 2 http://127.0.0.1:11434/api/version >/dev/null 2>&1 && break
    done
  fi
fi

if curl -s --max-time 2 http://127.0.0.1:11434/api/version >/dev/null 2>&1; then
  echo "✔ Ollama está corriendo."
  if command -v ollama >/dev/null 2>&1 &&
    ! ollama list 2>/dev/null | grep -qE "^${MODELO}[[:space:]:]"; then
    echo "⚠ No está el modelo '$MODELO'. Ejecutá: ollama pull $MODELO"
  fi
else
  echo "⚠ Ollama no está disponible: el catálogo y el carrito funcionan, pero el chat IA no responderá."
fi

# 2) Dependencias
if [ ! -d node_modules ]; then
  echo "→ Instalando dependencias…"
  npm install || exit 1
fi

# 3) Build de la app Vue
echo "→ Compilando la app…"
npm run build || exit 1

# 4) Backend: sirve la app compilada (dist/) y la API en el puerto 3001
if curl -s --max-time 2 http://127.0.0.1:3001/api/salud >/dev/null 2>&1; then
  echo "✔ El backend ya estaba corriendo en el puerto 3001."
else
  echo "→ Iniciando backend en el puerto 3001…"
  nohup npm run server >"$LOG_SERVER" 2>&1 &
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    sleep 1
    curl -s --max-time 2 http://127.0.0.1:3001/api/salud >/dev/null 2>&1 && break
  done
fi

if curl -s --max-time 2 http://127.0.0.1:3001/api/salud >/dev/null 2>&1; then
  echo
  echo "✅ Luana Store lista en: http://127.0.0.1:3001"
  echo "   Log del servidor: $LOG_SERVER"
  echo "   Para detenerlo: ./iniciar.sh stop"
else
  echo "✗ No se pudo iniciar el backend. Mirá el log: $LOG_SERVER"
  exit 1
fi
