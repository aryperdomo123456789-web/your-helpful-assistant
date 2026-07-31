# Deploy — bingo.vr766.com (aaPanel + GitHub)

## Fluxo oficial de trabalho

```
Lovable  →  GitHub  →  aaPanel (VPS)
(edição)    (fonte)     (produção real)
```

- **Lovable = ambiente de desenvolvimento/edição.** É onde o código é escrito e testado.
  A preview do Lovable **não é** o ambiente de produção do cliente.
- **GitHub = fonte única da verdade.** Todo commit do Lovable sobe automaticamente para o repositório.
- **aaPanel (VPS) = produção.** O servidor puxa do GitHub (`git pull`), builda e roda o app com PM2
  na porta **7171**, atrás do Nginx com SSL.

Nunca edite arquivos direto no servidor: a próxima `git pull` sobrescreve. Edite no Lovable → sobe
para o GitHub → atualize o servidor.

---

## Requisitos no servidor

- Node.js **20 ou superior** (aaPanel → App Store → "Node.js Version Manager")
- PM2 (`npm i -g pm2`)
- Nginx (já instalado pelo aaPanel)
- Porta **7171** liberada em aaPanel → Security

---

## Primeiro deploy (já feito o `git clone`)

### 1. Instalar dependências

```bash
cd /www/wwwroot/bingo.vr766.com && npm ci
```

### 2. Criar o `.env` de produção

```bash
cd /www/wwwroot/bingo.vr766.com
cat > .env <<'EOF'
PORT=7171
HOST=127.0.0.1
NODE_ENV=production

VITE_SUPABASE_URL="https://SEU-PROJETO.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."
VITE_SUPABASE_PROJECT_ID="SEU-PROJETO"

SUPABASE_URL="https://SEU-PROJETO.supabase.co"
SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."
SUPABASE_SERVICE_ROLE_KEY="sb_secret_..."
EOF
chmod 600 .env
```

> **Atenção:** `SUPABASE_SERVICE_ROLE_KEY` é obrigatória — as funções de servidor
> (abrir rodada, sortear bola, vender cartela, carteira) usam o cliente administrativo.
> Sem ela, o app sobe mas essas operações falham.

### 3. Build para Node (não Cloudflare)

```bash
cd /www/wwwroot/bingo.vr766.com && NITRO_PRESET=node_server npm run build
```

Saída esperada: `.output/server/index.mjs`.

### 4. Subir com PM2 na porta 7171

```bash
cd /www/wwwroot/bingo.vr766.com
pm2 delete bingo 2>/dev/null
PORT=7171 HOST=127.0.0.1 pm2 start .output/server/index.mjs --name bingo --update-env
pm2 save && pm2 startup
```

### 5. Testar localmente

```bash
curl -I http://127.0.0.1:7171
```

Deve responder `HTTP/1.1 200 OK`.

### 6. Nginx (pelo aaPanel)

1. **Website → bingo.vr766.com → Reverse Proxy → Add**
   - Proxy name: `bingo`
   - Target URL: `http://127.0.0.1:7171`
   - Send domain: `$host`
2. **Website → bingo.vr766.com → SSL → Let's Encrypt** → aplicar e ativar
   "Force HTTPS".
3. **Security** → liberar apenas 80/443 para fora. A 7171 pode ficar fechada
   externamente (o Nginx acessa por `127.0.0.1`).

---

## Atualizações seguintes (rotina)

Depois de cada alteração publicada no Lovable (que vai para o GitHub):

```bash
cd /www/wwwroot/bingo.vr766.com \
  && git pull \
  && npm ci \
  && NITRO_PRESET=node_server npm run build \
  && pm2 restart bingo --update-env
```

Para automatizar, salve como script:

```bash
cat > /www/wwwroot/bingo.vr766.com/deploy.sh <<'EOF'
#!/usr/bin/env bash
set -e
cd /www/wwwroot/bingo.vr766.com
git pull
npm ci
NITRO_PRESET=node_server npm run build
pm2 restart bingo --update-env
pm2 save
echo "Deploy concluído."
EOF
chmod +x /www/wwwroot/bingo.vr766.com/deploy.sh
```

A partir daí, atualizar é só:

```bash
/www/wwwroot/bingo.vr766.com/deploy.sh
```

---

## Diagnóstico

| Sintoma | Comando |
| --- | --- |
| Ver logs do app | `pm2 logs bingo --lines 100` |
| Ver status/processos | `pm2 status` |
| Porta em uso | `ss -ltnp \| grep 7171` |
| 502 no navegador | app caiu → `pm2 restart bingo` e ver os logs |
| Erro de variável Supabase | conferir `.env` e rodar `pm2 restart bingo --update-env` |

---

## Chave SSH de deploy

O servidor usa uma deploy key exclusiva (`~/.ssh/bingo_deploy`) com o host alias
`github-bingo`, configurado em `~/.ssh/config`. O remote do repositório é:

```
git@github-bingo:aryperdomo123456789-web/your-helpful-assistant.git
```

A chave privada nunca sai do servidor; apenas a `.pub` foi cadastrada em
GitHub → Settings → Deploy keys.