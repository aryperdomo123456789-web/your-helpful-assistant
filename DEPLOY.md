# Deploy — bingo.vr766.com (aaPanel + GitHub)

## Fluxo oficial de trabalho

```
Lovable  →  GitHub  →  aaPanel (VPS)
(lab/dev)   (fonte)     (producao real)
```

- **Lovable = laboratorio/desenvolvimento.** É onde o codigo eh escrito, testado e ajustado.
  A preview do Lovable **NAO EH** a producao do cliente.
- **GitHub = fonte unica da verdade.** Todo commit do Lovable sobe automaticamente para o repositorio.
- **aaPanel (VPS) = producao real.** O servidor puxa do GitHub (`git pull`), builda e roda o app
  com PM2 na porta **7171**, atras do Nginx com SSL.

**Regra de ouro:** nunca edite arquivos direto no servidor. A proxima `git pull` sobrescreve.
Edite no Lovable → sobe para o GitHub → rode o deploy no servidor.

---

## Requisitos no servidor

- Node.js **22 ou superior** (o app exige Node 22+ por causa do TanStack Start)
- PM2 (`npm i -g pm2`)
- Nginx (ja instalado pelo aaPanel)
- Porta **7171** liberada em aaPanel → Security

---

## Pre-requisito critico: backend Supabase

O app usa funcoes administrativas (abrir rodada, sortear bola, pagar premio, ledger financeiro)
que precisam da **`SUPABASE_SERVICE_ROLE_KEY`**.

- No **Lovable Cloud** essa chave **NAO esta disponivel**.
- Para o aaPanel produzir 100%, voce precisa de um **projeto Supabase proprio (BYO)**
  e colar a `service_role` key no `.env` do servidor.

Sem a service role key o site sobe, mas as acoes administrativas do bingo falham.

---

## Primeiro deploy (comando unico)

Rode **um unico comando** no servidor. Substitua apenas `COLE_AQUI_A_SERVICE_ROLE_KEY`
pela chave do seu projeto Supabase.

```bash
export NVM_DIR="$HOME/.nvm" && . "$NVM_DIR/nvm.sh" && nvm use 22 && \
cd /www/wwwroot/bingo.vr766.com && \
cat > .env <<'EOF'
PORT=7171
HOST=127.0.0.1
NODE_ENV=production
VITE_SUPABASE_URL="https://kemaxsmwbqkhfkffwusc.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_60MLs-s5JTn_0bBU3aunBg_p5yoVEK1"
VITE_SUPABASE_PROJECT_ID="kemaxsmwbqkhfkffwusc"
SUPABASE_URL="https://kemaxsmwbqkhfkffwusc.supabase.co"
SUPABASE_PUBLISHABLE_KEY="sb_publishable_60MLs-s5JTn_0bBU3aunBg_p5yoVEK1"
SUPABASE_SERVICE_ROLE_KEY="COLE_AQUI_A_SERVICE_ROLE_KEY"
EOF
chmod 600 .env && \
git pull origin main && \
npm install --no-audit --no-fund && \
NITRO_PRESET=node_server npm run build && \
npm i -g pm2 >/dev/null 2>&1; pm2 delete bingo >/dev/null 2>&1; \
PORT=7171 HOST=127.0.0.1 pm2 start .output/server/index.mjs --name bingo --update-env && \
pm2 save && \
sleep 4 && echo "===== TESTE =====" && curl -I http://127.0.0.1:7171 && pm2 status
```

Se tudo der certo, a saida final mostra:

```
HTTP/1.1 200 OK
```

e o processo `bingo` com status `online`.

---

## Nginx + SSL (pelo aaPanel)

1. **Website → bingo.vr766.com → Reverse Proxy → Add**
   - Proxy name: `bingo`
   - Target URL: `http://127.0.0.1:7171`
   - Send domain: `$host`
2. **Website → bingo.vr766.com → SSL → Let's Encrypt** → aplicar e ativar **Force HTTPS**.
3. **Security** → liberar apenas 80/443 para fora. A 7171 pode ficar fechada externamente
   (o Nginx acessa por `127.0.0.1`).

---

## Atualizacoes seguintes (rotina)

Depois de cada alteracao publicada no Lovable (que vai para o GitHub):

```bash
/www/wwwroot/bingo.vr766.com/deploy.sh
```

Esse script ja esta versionado no repositorio e faz:

1. Garante Node 22 via nvm
2. `git pull origin main`
3. `npm install`
4. `NITRO_PRESET=node_server npm run build`
5. Reinicia o app no PM2
6. Testa se responde em `http://127.0.0.1:7171`

---

## Diagnostico

| Sintoma | Comando |
| --- | --- |
| Ver logs do app | `pm2 logs bingo --lines 100` |
| Ver status/processos | `pm2 status` |
| Porta em uso | `ss -ltnp \| grep 7171` |
| 502 no navegador | app caiu → `pm2 restart bingo` e ver os logs |
| Erro de variavel Supabase | conferir `.env` e rodar `pm2 restart bingo --update-env` |

---

## Chave SSH de deploy

O servidor usa uma deploy key exclusiva (`~/.ssh/bingo_deploy`) com o host alias
`github-bingo`, configurado em `~/.ssh/config`. O remote do repositorio eh:

```
git@github-bingo:aryperdomo123456789-web/your-helpful-assistant.git
```

A chave privada nunca sai do servidor; apenas a `.pub` foi cadastrada em
GitHub → Settings → Deploy keys.
