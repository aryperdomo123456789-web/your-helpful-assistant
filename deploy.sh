#!/usr/bin/env bash
set -e

# Deploy script para bingo.vr766.com no aaPanel
# Fluxo: Lovable (edicao) -> GitHub -> aaPanel/VPS (producao)

PROJECT_DIR="/www/wwwroot/bingo.vr766.com"
APP_NAME="bingo"
PORT="7171"
HOST="127.0.0.1"

cd "$PROJECT_DIR"

# Garante Node 22 via nvm
export NVM_DIR="$HOME/.nvm"
if [ -s "$NVM_DIR/nvm.sh" ]; then
  . "$NVM_DIR/nvm.sh"
  nvm use 22 >/dev/null 2>&1 || nvm install 22
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" != "22" ]; then
  echo "Erro: Node.js 22 eh obrigatorio. Versao atual: $(node -v)"
  exit 1
fi

echo "==> Atualizando codigo do GitHub..."
git pull origin main

echo "==> Instalando dependencias..."
npm install --no-audit --no-fund

echo "==> Buildando para Node (NITRO_PRESET=node_server)..."
NITRO_PRESET=node_server npm run build

echo "==> Garantindo PM2..."
npm i -g pm2 >/dev/null 2>&1 || true

echo "==> Subindo/reiniciando app no PM2..."
pm2 delete "$APP_NAME" >/dev/null 2>&1 || true
PORT="$PORT" HOST="$HOST" pm2 start .output/server/index.mjs --name "$APP_NAME" --update-env
pm2 save

echo "==> Testando localhost..."
sleep 4
if curl -sf -o /dev/null http://"$HOST":"$PORT"; then
  echo "==> OK: app respondendo em http://$HOST:$PORT"
else
  echo "==> ERRO: app nao respondeu. Ver logs: pm2 logs $APP_NAME --lines 50"
  exit 1
fi

pm2 status

echo "==> Deploy concluido."
