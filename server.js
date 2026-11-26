'use strict';

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { Server } = require('socket.io');
const { buildSeed, fileKind } = require('./seed');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || '127.0.0.1';
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function loadStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (parsed && parsed.workspace && Array.isArray(parsed.messages)) {
        return parsed;
      }
    }
  } catch (error) {
    console.warn('[Bproo] Store illisible, réinitialisation :', error.message);
  }
  const seed = buildSeed();
  fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2));
  return seed;
}

let state = loadStore();

function saveStore() {
  const temp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(state, null, 2));
  fs.renameSync(temp, STORE_PATH);
}

function currentUser() {
  return state.users.find((user) => user.id === state.currentUserId);
}

function publicState() {
  return state;
}

function broadcast() {
  io.emit('workspace:update', publicState());
}

function conversationExists(id) {
  return state.channels.some((c) => c.id === id) || state.dms.some((d) => d.id === id);
}

function findMessage(id, parentId) {
  for (const message of state.messages) {
    if (message.id === id) return message;
    if (parentId && message.id === parentId) {
      const reply = (message.replies || []).find((r) => r.id === id);
      if (reply) return reply;
    }
    if (!parentId) {
      const reply = (message.replies || []).find((r) => r.id === id);
      if (reply) return reply;
    }
  }
  return null;
}

function makeId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function slugifyChannel(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function safeName(value) {
  const base = path.basename(String(value || 'fichier')).trim();
  const cleaned = base
    .replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^\.+/, '')
    .slice(0, 120);
  return cleaned || 'fichier';
}

function extensionFor(name, mime) {
  const fromName = path.extname(name).toLowerCase().replace(/[^.a-z0-9]/g, '');
  if (fromName && fromName.length <= 9) return fromName;
  const map = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
    'application/pdf': '.pdf',
    'text/plain': '.txt',
    'text/csv': '.csv',
    'application/zip': '.zip',
  };
  return map[mime] || '';
}

const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.msi', '.bat', '.cmd', '.ps1', '.scr', '.com', '.jar', '.vbs', '.js', '.html', '.htm',
]);

function persistIncomingFiles(incoming) {
  if (!Array.isArray(incoming) || incoming.length === 0) return [];
  if (incoming.length > MAX_FILES) {
    const error = new Error(`Vous pouvez joindre au maximum ${MAX_FILES} fichiers.`);
    error.status = 400;
    throw error;
  }

  return incoming.map((item) => {
    const name = safeName(item.name);
    const mime = String(item.type || 'application/octet-stream').slice(0, 150);
    const ext = extensionFor(name, mime);
    if (BLOCKED_EXTENSIONS.has(ext)) {
      const error = new Error(`Le format ${ext} n’est pas autorisé.`);
      error.status = 400;
      throw error;
    }

    const match = /^data:([^;]+);base64,(.+)$/s.exec(String(item.data || ''));
    if (!match) {
      const error = new Error('Le fichier reçu est invalide.');
      error.status = 400;
      throw error;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > MAX_FILE_BYTES) {
      const error = new Error(`« ${name} » dépasse la limite de 10 Mo.`);
      error.status = 400;
      throw error;
    }

    const stored = `${Date.now()}-${crypto.randomBytes(5).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, stored), buffer);

    return {
      id: makeId('f'),
      name,
      mime,
      size: buffer.length,
      kind: fileKind(mime, name),
      url: `/uploads/${stored}`,
      storage: 'uploads',
    };
  });
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: false },
  maxHttpBufferSize: 1e6,
});

app.disable('x-powered-by');
app.use(express.json({ limit: '42mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1h', fallthrough: true }));
app.use('/sample-files', express.static(path.join(PUBLIC_DIR, 'sample-files'), { maxAge: '1h' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: 'Bproo Team', time: new Date().toISOString() });
});

app.get('/api/state', (req, res) => {
  res.json(publicState());
});

app.post('/api/read', (req, res) => {
  const conversationId = String(req.body?.conversationId || '');
  if (!conversationExists(conversationId)) {
    return res.status(404).json({ error: 'Conversation introuvable.' });
  }
  state.reads[conversationId] = new Date().toISOString();
  saveStore();
  broadcast();
  return res.json({ ok: true, reads: state.reads });
});

app.post('/api/channels', (req, res, next) => {
  try {
    const name = slugifyChannel(req.body?.name);
    const description = String(req.body?.description || '').trim().slice(0, 220);
    const isPrivate = Boolean(req.body?.isPrivate);
    if (name.length < 2) {
      return res.status(400).json({ error: 'Le nom du canal doit contenir au moins 2 caractères.' });
    }
    if (state.channels.some((channel) => channel.name === name)) {
      return res.status(409).json({ error: `Le canal #${name} existe déjà.` });
    }

    const channel = {
      id: `c-${name}`,
      name,
      description: description || 'Un nouvel espace pour faire avancer les idées.',
      isPrivate,
      memberIds: Array.from(new Set([state.currentUserId, 'u-sofia'])),
      createdAt: new Date().toISOString(),
    };
    state.channels.push(channel);
    state.reads[channel.id] = new Date().toISOString();
    state.messages.push({
      id: makeId('m'),
      conversationId: channel.id,
      authorId: state.currentUserId,
      body: `a créé le canal #${name}. ${description ? `Objectif : ${description}` : 'Bienvenue !'}`,
      createdAt: new Date().toISOString(),
      files: [],
      reactions: [],
      replies: [],
      system: true,
    });
    saveStore();
    broadcast();
    return res.status(201).json({ channel, state: publicState() });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/dms', (req, res) => {
  const userId = String(req.body?.userId || '');
  const user = state.users.find((candidate) => candidate.id === userId);
  if (!user || user.id === state.currentUserId) {
    return res.status(400).json({ error: 'Utilisateur introuvable.' });
  }
  let dm = state.dms.find((item) => item.userId === userId);
  if (!dm) {
    dm = { id: `dm-${userId}`, userId, createdAt: new Date().toISOString() };
    state.dms.push(dm);
    state.reads[dm.id] = new Date().toISOString();
    saveStore();
    broadcast();
  }
  return res.status(201).json({ dm, state: publicState() });
});

app.post('/api/messages', (req, res, next) => {
  try {
    const conversationId = String(req.body?.conversationId || '');
    if (!conversationExists(conversationId)) {
      return res.status(404).json({ error: 'Conversation introuvable.' });
    }
    const body = String(req.body?.body || '').trim().slice(0, 8000);
    const uploaded = persistIncomingFiles(req.body?.files || []);
    if (!body && uploaded.length === 0) {
      return res.status(400).json({ error: 'Le message est vide.' });
    }

    const message = {
      id: makeId('m'),
      conversationId,
      authorId: state.currentUserId,
      body,
      createdAt: new Date().toISOString(),
      files: uploaded,
      reactions: [],
      replies: [],
    };

    const parentId = String(req.body?.parentId || '');
    if (parentId) {
      const parent = state.messages.find((item) => item.id === parentId);
      if (!parent || parent.conversationId !== conversationId) {
        return res.status(404).json({ error: 'Fil de discussion introuvable.' });
      }
      message.parentId = parentId;
      parent.replies = parent.replies || [];
      parent.replies.push(message);
    } else {
      state.messages.push(message);
    }

    state.reads[conversationId] = new Date().toISOString();
    saveStore();
    broadcast();
    return res.status(201).json({ message, state: publicState() });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/reactions', (req, res) => {
  const messageId = String(req.body?.messageId || '');
  const emoji = String(req.body?.emoji || '').slice(0, 12);
  if (!messageId || !emoji) {
    return res.status(400).json({ error: 'Réaction invalide.' });
  }
  const target = findMessage(messageId, req.body?.parentId);
  if (!target) {
    return res.status(404).json({ error: 'Message introuvable.' });
  }
  target.reactions = target.reactions || [];
  let reaction = target.reactions.find((item) => item.emoji === emoji);
  if (!reaction) {
    reaction = { emoji, users: [] };
    target.reactions.push(reaction);
  }
  const index = reaction.users.indexOf(state.currentUserId);
  if (index >= 0) {
    reaction.users.splice(index, 1);
  } else {
    reaction.users.push(state.currentUserId);
  }
  if (reaction.users.length === 0) {
    target.reactions = target.reactions.filter((item) => item.emoji !== emoji);
  }
  saveStore();
  broadcast();
  return res.json({ ok: true, state: publicState() });
});

app.use(express.static(PUBLIC_DIR, { extensions: ['html'], maxAge: 0 }));

app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
  return res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.use((error, req, res, next) => {
  console.error('[Bproo]', error);
  const status = error.status || 500;
  res.status(status).json({
    error: status === 500 ? 'Une erreur interne est survenue.' : error.message,
  });
});

io.on('connection', (socket) => {
  socket.emit('workspace:hello', {
    app: 'Bproo Team',
    currentUserId: state.currentUserId,
    serverTime: new Date().toISOString(),
  });

  socket.on('typing', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const conversationId = String(payload.conversationId || '');
    if (!conversationExists(conversationId)) return;
    socket.broadcast.emit('typing', {
      conversationId,
      userId: state.currentUserId,
      name: currentUser()?.name || 'Quelqu’un',
      isTyping: Boolean(payload.isTyping),
    });
  });

  socket.on('disconnect', () => {
    // Presence is intentionally lightweight for this local demo.
  });
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  ╭──────────────────────────────────────────────╮');
  console.log('  │  Bproo Team · messagerie d’équipe            │');
  console.log(`  │  http://${HOST}:${PORT}${' '.repeat(Math.max(0, 28 - String(PORT).length))}│`);
  console.log('  ╰──────────────────────────────────────────────╯');
  console.log('');
});

process.on('SIGINT', () => {
  console.log('\n[Bproo] Arrêt du serveur.');
  server.close(() => process.exit(0));
});
