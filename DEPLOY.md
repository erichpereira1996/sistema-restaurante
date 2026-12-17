# 🚀 Deploy do Sistema Restaurante no Render

O sistema está preparado para rodar na nuvem via **Render** (grátis/plano Starter), acessível de qualquer lugar pelo navegador.

## Pré-requisitos
- Uma conta no [Render.com](https://render.com) (grátis)
- O código no GitHub (ou outro Git)

## Passo a passo

### 1. Enviar o código para o GitHub

No terminal (no Windows, use Git Bash):

```bash
cd "C:/Users/Erich/OneDrive/Documentos/SistemaRestaurante"
git init
git add .
git commit -m "Sistema restaurante pronto para deploy"
git remote add origin https://github.com/SEU_USUARIO/sistema-restaurante.git
git branch -M main
git push -u origin main
```

> Se não tiver o Git instalado, baixe em: https://git-scm.com/

### 2. Criar o serviço no Render

1. Acesse https://dashboard.render.com/
2. Clique em **"New +"** → **"Web Service"**
3. Conecte sua conta do GitHub e selecione o repo `sistema-restaurante`
4. Preencha:
   - **Name**: `restaurante`
   - **Environment**: `Docker`
   - **Branch**: `main`
   - **Plan**: `Starter` (grátis)
5. Clique em **"Advanced"** e adicione:
   - **Disk**: nome `restaurante-data`, mount path `/data`, tamanho `1 GB`
6. Clique em **"Create Web Service"**

### 3. Variáveis de ambiente

No painel do Render, vá em **Environment** e adicione (se necessário):

| Chave | Valor |
|-------|-------|
| `NODE_ENV` | `production` |
| `PORT` | `3000` |
| `DB_PATH` | `/data/restaurante.db` |

> O `render.yaml` já configura isso automaticamente.

### 4. Aguardar o build

O Render vai:
1. Baixar o código do GitHub
2. Criar a imagem Docker
3. Iniciar o servidor na porta 3000
4. Montar o disco persistente em `/data`

Quando terminar, você verá uma URL como: `https://restaurante-xyz.onrender.com`

### 5. Acessar o sistema

- **Sistema completo**: `https://SEU-URL.onrender.com/admin.html`
- **Garçom (mobile)**: `https://SEU-URL.onrender.com/`
- **Caixa**: `https://SEU-URL.onrender.com/caixa.html`
- **Cozinha**: `https://SEU-URL.onrender.com/cozinha.html`
- **Dashboard**: `https://SEU-URL.onrender.com/dashboard.html`
- **Login**: `https://SEU-URL.onrender.com/login.html`

Login padrão: `admin` / `admin123`

### 6. Banco de dados

O banco SQLite fica salvo no disco persistente do Render (`/data/restaurante.db`). Se reiniciar o serviço, os dados (cardápio, mesas, pedidos) são mantidos.

**Importante**: se quiser recomeçar do zero, exclua o disco no painel do Render e reimplemente.

---

## Acessando de qualquer lugar

Como é uma URL pública HTTPS, você pode acessar:
- Do celular do garçom (WiFi ou 4G/5G)
- Do computador da cozinha
- De outro computador em qualquer rede
- De fora do restaurante

Basta abrir o navegador e digitar a URL do Render.

---

## Problemas comuns

| Problema | Solução |
|----------|---------|
| Build falha | Verifique se todos os arquivos estão no GitHub (`git push`) |
| Site não carrega | Aguarde 1-2 minutos após o deploy; cheque os Logs no Render |
| Banco não persiste | Confirme que o Disk está montado em `/data` no plano Starter |
| Erro de CORS | O sistema já aceita requisições de qualquer origem via navegador |

---

## Arquivos do projeto para deploy

- `server.js` — servidor Node.js
- `package.json` — dependências
- `Dockerfile` — imagem Docker
- `render.yaml` — configuração do Render
- `public/` — todas as telas (HTML/CSS/JS)
- `data/restaurante.db` — banco local (substituído pelo disco na nuvem)

