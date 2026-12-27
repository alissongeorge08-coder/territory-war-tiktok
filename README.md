# Territory War Brasil — TikTok Live

Jogo de conquista de território integrado ao TikTok Live, pronto para deploy no [Render.com](https://render.com).

## Estrutura

```
territory-war-tiktok/
├── index.html        # Jogo (canvas, 12 times, Spatial Hash Grid, WS client)
├── index.js          # Servidor HTTP + WebSocket + ponte TikTok Live
├── package.json      # Dependências e script de start
├── .gitignore        # node_modules, .env, temporários
└── README.md
```

## Como funciona

1. O navegador abre `index.html` e conecta via WebSocket em `/ws?user=@SEU_USUARIO_TIKTOK`.
2. O backend (`index.js`) recebe a conexão, inicia um `WebcastPushConnection` do `tiktok-live-connector` com esse usuário e repassa eventos (`comment`, `gift`, `status`, `error`) em JSON para o jogo.
3. No jogo:
   - Comentários com nome de time criam 1 círculo por usuário.
   - Gifts (rosas etc.) aplicam poder em 2 fases: velocidade primeiro (até `MAX_SPEED_MULT = 4.8`), depois tamanho e força de conquista.

## Deploy no Render.com

1. Crie um repositório público no GitHub e faça push deste projeto.
2. No Render, crie um novo **Web Service** conectando o repositório.
3. Defina:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start` (ou `node index.js`)
   - **Runtime:** Node
   - O Render injetará automaticamente a variável de ambiente `PORT`.

## Executar localmente

```bash
cd territory-war-tiktok
npm install
npm start
```

Acesse `http://localhost:8080/`.

O WebSocket fica em `ws://localhost:8080/ws?user=@SEU_USUARIO_TIKTOK`.

## Variáveis de ambiente

- `PORT` — porta do servidor (padrão: `8080`)

## Tecnologias

- Node.js + `ws` (WebSocket)
- `tiktok-live-connector` (ponte TikTok Live)
- HTML5 Canvas + Tailwind CSS (frontend)
