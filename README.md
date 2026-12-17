# Sistema de Restaurante

Sistema web de pedidos para restaurante: garçom (mobile) + cozinha + caixa + administração, com banco de dados persistente.

## Rodar localmente

```bash
npm install
npm start
```

Acesse:
- Garçom: http://localhost:3000/
- Cozinha: http://localhost:3000/cozinha.html
- Caixa: http://localhost:3000/caixa.html
- Admin: http://localhost:3000/admin.html

## Deploy em nuvem (Render - recomendado, grátis)

1. Crie conta em https://render.com
2. Crie um **New Web Service** conectando este repositório (ou faça upload)
3. Render detecta o `Dockerfile` automaticamente
4. Configure o **Disk** (1GB) montado em `/data` (para persistir o SQLite)
5. Deploy! A URL será algo como `https://restaurante-xxxx.onrender.com`

Variáveis de ambiente (já definidas no `render.yaml`):
- `PORT` (Render define automaticamente)
- `DB_PATH=/data/restaurante.db`
- `NODE_ENV=production`

## Deploy em nuvem (Railway)

1. Crie conta em https://railway.app
2. New Project → Deploy from GitHub repo (ou "Empty Project" + upload)
3. Railway detecta o Dockerfile
4. Adicione um **Volume** montado em `/data`
5. Defina env var `DB_PATH=/data/restaurante.db`

## Deploy em nuvem (Fly.io)

```bash
fly launch
fly volumes create restaurante_data --size 1
fly secrets set DB_PATH=/data/restaurante.db
fly deploy
```

## Deploy com Docker (VPS / servidor próprio)

```bash
docker build -t restaurante .
docker run -d -p 80:3000 -v restaurante-data:/data --name restaurante restaurante
```

## Acessar no celular (mesma rede)

Se rodando localmente, descubra o IP do PC (`ipconfig`) e acesse `http://IP-DO-PC:3000/` no celular.

## Backup do banco

O banco SQLite fica em `/data/restaurante.db`. Faça backup copiando esse arquivo.
