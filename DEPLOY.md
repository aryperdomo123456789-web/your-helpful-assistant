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

## Pre-requisito: projeto Supabase proprio (BYO)

O app usa funcoes administrativas (abrir rodada, sortear bola, pagar premio, ledger financeiro)
que precisam da **`SUPABASE_SERVICE_ROLE_KEY`** (nas chaves novas: `sb_secret_...`).

No **Lovable Cloud** essa chave **NAO esta disponivel**, entao a producao no aaPanel usa o
projeto Supabase do cliente. As migracoes ficam versionadas em `supabase/migrations/`.

### Subir o schema no banco novo

Cole o conteudo de `supabase/migrations/*.sql` (em ordem) no **SQL Editor** do Supabase.

### Criar o admin dono

1. Authentication -> Users -> **Add user** -> marque **Auto Confirm User**
   (e-mail e senha do dono).
2. No SQL Editor:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'SEU-EMAIL-DE-ADMIN'
on conflict do nothing;
```

Alternativa: definir `BOOTSTRAP_ADMIN_EMAIL` no `.env` com o mesmo e-mail e clicar em
**Reivindicar admin** dentro de `/admin`. Isso so funciona para aquele e-mail exato e
somente enquanto nao existir nenhum admin no sistema.

Depois de logado, o dono troca e-mail/senha em **/admin -> Minha conta** e cria os demais
usuarios (jogador, operador de bar ou outro admin) em **/admin -> Equipe -> Criar usuario**.

---

## Primeiro deploy (comando unico)

Rode **um unico comando** no servidor, trocando os valores do seu projeto Supabase.

```bash
export NVM_DIR="$HOME/.nvm" && . "$NVM_DIR/nvm.sh" && nvm use 22 && \
cd /www/wwwroot/bingo.vr766.com && \
git pull origin main && \
cat > .env <<'EOF'
PORT=7171
HOST=127.0.0.1
NODE_ENV=production
VITE_SUPABASE_URL="https://SEU-PROJETO.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_XXXX"
VITE_SUPABASE_PROJECT_ID="SEU-PROJETO"
SUPABASE_URL="https://SEU-PROJETO.supabase.co"
SUPABASE_PUBLISHABLE_KEY="sb_publishable_XXXX"
SUPABASE_SERVICE_ROLE_KEY="sb_secret_XXXX"
BOOTSTRAP_ADMIN_EMAIL="SEU-EMAIL-DE-ADMIN"
EOF
chmod 600 .env && \
rm -rf .output && \
npm install --no-audit --no-fund && \
NITRO_PRESET=node_server npm run build && \
npm i -g pm2 >/dev/null 2>&1; pm2 delete bingo >/dev/null 2>&1; \
PORT=7171 HOST=127.0.0.1 pm2 start .output/server/index.mjs --name bingo --update-env && \
pm2 save && \
sleep 4 && echo "===== TESTE =====" && curl -I http://127.0.0.1:7171 && pm2 status
```

> O `.env` esta no `.gitignore`. Ele existe apenas no servidor, com `chmod 600`.
> Nunca cole a `sb_secret_` em chat, README ou commit.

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
