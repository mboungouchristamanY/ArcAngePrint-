import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Server } from 'socket.io'
import { createApp } from './server/app.js'
import { createAuth } from './server/auth.js'
import { createDb } from './server/db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 5000)
const DIST_DIR = path.join(__dirname, 'dist')
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'server')
const DATA_FILE = path.join(DATA_DIR, 'data.json')
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads')

const DEFAULT_PASSWORD = 'ArcAngePrint@2026'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || DEFAULT_PASSWORD
const SESSION_SECRET = process.env.SESSION_SECRET || randomBytes(32).toString('hex')
const CORS_ORIGIN = process.env.CORS_ORIGIN || false

if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  console.warn('[arcangeprint] SESSION_SECRET absent : les sessions admin seront invalidées à chaque redémarrage.')
}
if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD) {
  console.warn('[arcangeprint] ADMIN_PASSWORD absent : le mot de passe de démonstration est utilisé. Définissez-le sur Render.')
}

const db = createDb(DATA_FILE, UPLOAD_DIR)
const auth = createAuth({ secret: SESSION_SECRET, password: ADMIN_PASSWORD })

let io = null
const app = createApp({
  db,
  auth,
  notify: (event, payload) => {
    if (io) io.emit(event, payload)
  },
  distDir: DIST_DIR,
})

const httpServer = createServer(app)
io = new Server(httpServer, {
  cors: { origin: CORS_ORIGIN },
  maxHttpBufferSize: 200_000,
})

io.use((socket, next) => {
  const token = socket.handshake.auth?.token
  const payload = token ? auth.verify(token) : null
  socket.data.admin = Boolean(payload && payload.role === 'admin')
  next()
})

io.on('connection', (socket) => {
  socket.join('comptoir')

  socket.on('chat:message', (message) => {
    const text = String(message?.text || '').trim().slice(0, 2000)
    if (!text) return
    const sender = socket.data.admin ? 'admin' : 'client'
    const id =
      typeof message?.id === 'string' && message.id.length <= 80
        ? message.id
        : `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    io.to('comptoir').emit('chat:message', {
      id,
      sender,
      name: sender === 'admin' ? 'Le comptoir' : String(message?.name || 'Client').slice(0, 60),
      text,
      orderId: message?.orderId ? String(message.orderId).slice(0, 40) : null,
      kind: 'text',
      at: Date.now(),
    })
  })

  socket.on('chat:typing', () => {
    socket.to('comptoir').emit('chat:typing', { from: socket.data.admin ? 'admin' : 'client' })
  })
})

httpServer.listen(PORT, () => {
  console.log(`ArcAngePrint prêt sur http://localhost:${PORT}`)
  console.log(`Données : ${DATA_FILE}`)
})
