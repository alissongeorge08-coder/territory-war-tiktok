const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { WebcastPushConnection } = require('tiktok-live-connector');

const PORT = process.env.PORT || 8080;
const PROJECT_ROOT = path.resolve();

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
};

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Arquivo não encontrado');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  let filePath = path.join(PROJECT_ROOT, req.url === '/' ? 'index.html' : req.url);

  // Segurança simples: evita navegação de diretórios
  const normalized = path.normalize(filePath);
  if (!normalized.startsWith(PROJECT_ROOT + path.sep) && normalized !== PROJECT_ROOT) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Acesso negado');
    return;
  }

  fs.stat(normalized, (err, stats) => {
    if (err || !stats.isFile()) {
      serveFile(res, path.join(PROJECT_ROOT, 'index.html'));
      return;
    }
    serveFile(res, normalized);
  });
});

const wss = new WebSocketServer({ server, path: '/ws' });

// Conexões ativas do TikTok associadas a cada cliente WebSocket
const tiktokConnections = new Map();

function disconnectTikTok(ws) {
  const conn = tiktokConnections.get(ws);
  if (conn) {
    try {
      conn.disconnect();
    } catch (e) {
      // ignora erro ao desconectar
    }
    tiktokConnections.delete(ws);
  }
}

wss.on('connection', (ws, req) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const user = url.searchParams.get('user');

    if (!user) {
      ws.send(JSON.stringify({ status: 'error', error: 'Parâmetro ?user=ARROBA_DO_TIKTOK é obrigatório' }));
      ws.close();
      return;
    }

    const ttUsername = user.replace(/^@/, '').trim();
    ws.send(JSON.stringify({ status: 'connecting', user: ttUsername }));

    const tiktokConn = new WebcastPushConnection(ttUsername);
    tiktokConnections.set(ws, tiktokConn);

    tiktokConn.connect().then(() => {
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({ status: 'connected', user: ttUsername }));
      }
    }).catch((err) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({ status: 'error', error: err.message || 'Falha ao conectar ao TikTok' }));
      }
    });

    tiktokConn.on('comment', (data) => {
      if (ws.readyState !== ws.OPEN) return;
      ws.send(JSON.stringify({
        type: 'comment',
        user: data.uniqueId,
        avatar: data.profilePictureUrl || null,
        text: data.comment,
      }));
    });

    tiktokConn.on('gift', (data) => {
      if (ws.readyState !== ws.OPEN) return;
      // Ignora pacotes parciais de gift (tipo 1 sem repeatEnd)
      if (data.giftType === 1 && !data.repeatEnd) return;
      ws.send(JSON.stringify({
        type: 'gift',
        user: data.uniqueId,
        avatar: data.profilePictureUrl || null,
        coins: (data.diamondCount || 1) * (data.repeatCount || 1),
      }));
    });

    tiktokConn.on('error', (err) => {
      if (ws.readyState !== ws.OPEN) return;
      ws.send(JSON.stringify({ status: 'error', error: err.message || 'Erro na conexão TikTok' }));
    });

    tiktokConn.on('disconnected', () => {
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({ status: 'disconnected' }));
      }
      tiktokConnections.delete(ws);
    });

    ws.on('close', () => {
      disconnectTikTok(ws);
    });

    ws.on('error', () => {
      disconnectTikTok(ws);
    });
  } catch (err) {
    ws.send(JSON.stringify({ status: 'error', error: err.message || 'Erro interno' }));
    ws.close();
  }
});

server.listen(PORT, () => {
  console.log(`Territory War Brasil rodando na porta ${PORT}`);
  console.log(`Acesse: http://localhost:${PORT}/`);
  console.log(`WebSocket: ws://localhost:${PORT}/ws?user=ARROBA_DO_TIKTOK`);
});
