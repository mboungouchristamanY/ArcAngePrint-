import express from 'express'
import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { computeQuote } from '../src/lib/pricing.js'
import {
  BINDING_OPTIONS,
  DELIVERY_OPTIONS,
  ORDER_STAGES,
  PAPER_OPTIONS,
} from '../src/lib/constants.js'
import { bearerToken } from './auth.js'

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.jpg', '.jpeg', '.png', '.webp'])
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024

const PAPER_IDS = new Set(PAPER_OPTIONS.map((option) => option.id))
const BINDING_IDS = new Set(BINDING_OPTIONS.map((option) => option.id))
const DELIVERY_IDS = new Set(DELIVERY_OPTIONS.map((option) => option.id))
const COLOR_MODES = new Set(['bw', 'color'])
const SIDE_MODES = new Set(['simple', 'duplex'])

function clampInt(value, min, max, fallback = min) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function pick(value, allowed, fallback) {
  return allowed.has(value) ? value : fallback
}

function createRateLimiter({ windowMs, max }) {
  const hits = new Map()
  return (req, res, next) => {
    const key = req.ip || 'unknown'
    const now = Date.now()
    const recent = (hits.get(key) || []).filter((stamp) => now - stamp < windowMs)
    if (recent.length >= max) {
      return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' })
    }
    recent.push(now)
    hits.set(key, recent)
    return next()
  }
}

function orderView(order, includeToken = false) {
  if (!order) return null
  const { clientToken, ...rest } = order
  const view = {
    ...rest,
    createdAtIso: new Date(order.createdAt).toISOString(),
    stage: ORDER_STAGES[order.status]?.label || '',
  }
  if (includeToken) view.clientToken = clientToken
  return view
}

export function createApp({ db, auth, notify, distDir }) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '256kb' }))
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    next()
  })

  const loginLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 12 })
  const uploadLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 60 })

  function requireAdmin(req, res, next) {
    const payload = auth.verify(bearerToken(req))
    if (!payload || payload.role !== 'admin') {
      return res.status(401).json({ error: 'Session atelier requise.' })
    }
    req.admin = payload
    return next()
  }

  function requireClient(req, res, next) {
    const payload = auth.verify(bearerToken(req))
    if (!payload || payload.role !== 'client' || !payload.clientId) {
      return res.status(401).json({ error: 'Connexion client requise.' })
    }
    req.client = payload
    return next()
  }

  const upload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, done) => done(null, db.uploadDir),
      filename: (_req, file, done) => {
        const extension = path.extname(file.originalname).toLowerCase()
        done(null, `${Date.now()}-${randomUUID()}${extension}`)
      },
    }),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter: (_req, file, done) => {
      const extension = path.extname(file.originalname).toLowerCase()
      if (!ALLOWED_EXTENSIONS.has(extension)) {
        const error = new Error('Format de fichier non accepté.')
        error.status = 415
        return done(error)
      }
      return done(null, true)
    },
  })

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'arcangeprint', time: new Date().toISOString() })
  })

  app.get('/api/config', (_req, res) => {
    res.json({ settings: db.getSettings() })
  })

  app.post('/api/auth/admin', loginLimiter, (req, res) => {
    const password = String(req.body?.password || '')
    if (!password || !auth.verifyPassword(password)) {
      return res.status(401).json({ error: 'Mot de passe atelier incorrect.' })
    }
    const { token, expiresAt } = auth.issue('admin')
    return res.json({ ok: true, token, expiresAt })
  })

  app.get('/api/auth/admin', requireAdmin, (_req, res) => {
    res.json({ ok: true })
  })

  app.post('/api/auth/client', loginLimiter, (req, res) => {
    const phone = String(req.body?.phone || '').trim()
    if (phone.replace(/\D/g, '').length < 8) {
      return res.status(400).json({ error: 'Un numéro WhatsApp complet est requis.' })
    }
    const clientId = db.clientIdForPhone(phone)
    const existing = db.getClient(clientId)
    const name = String(req.body?.name || existing?.name || '').trim()
    if (!existing && name) db.upsertClient({ name, phone })
    const { token, expiresAt } = auth.issue('client', { clientId })
    return res.json({
      ok: true,
      token,
      expiresAt,
      client: db.getClient(clientId) || { id: clientId, name: name || 'Client atelier', phone },
    })
  })

  app.post('/api/upload', uploadLimiter, upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Aucun fichier reçu.' })
    try {
      const checksum = createHash('sha256').update(fs.readFileSync(req.file.path)).digest('hex')
      const file = db.addFile({
        id: `f_${randomUUID()}`,
        storedAs: req.file.filename,
        originalName: req.file.originalname,
        mime: req.file.mimetype,
        size: req.file.size,
        sha256: checksum,
      })
      return res.status(201).json({ ok: true, file })
    } catch {
      return res.status(500).json({ error: 'Le fichier n’a pas pu être vérifié.' })
    }
  })

  app.post('/api/orders', (req, res) => {
    const body = req.body || {}
    const file = db.getFile(String(body.fileId || ''))
    if (!file) return res.status(400).json({ error: 'Déposez un fichier valide avant de valider la commande.' })
    if (String(body.phone || '').replace(/\D/g, '').length < 8) {
      return res.status(400).json({ error: 'Un numéro WhatsApp complet est requis pour vous joindre.' })
    }

    const settings = db.getSettings()
    const pages = clampInt(body.pages, 1, 2000, 1)
    const copies = clampInt(body.copies, 1, 500, 1)
    const colorMode = pick(body.colorMode, COLOR_MODES, 'bw')
    const sides = pick(body.sides, SIDE_MODES, 'simple')
    const paper = pick(body.paper, PAPER_IDS, 'standard')
    const binding = pick(body.binding, BINDING_IDS, 'none')
    const delivery = pick(body.delivery, DELIVERY_IDS, 'express')

    const quote = computeQuote({
      pages,
      copies,
      colorMode,
      sides,
      paper,
      binding,
      delivery,
      rates: settings.rates,
      energyMode: settings.energyMode,
    })

    const client = db.upsertClient({ name: body.clientName, phone: body.phone })
    const clientToken = randomBytes(24).toString('hex')
    const order = db.createOrder({
      clientId: client.id,
      client: client.name,
      phone: client.phone,
      fileId: file.id,
      file: file.originalName,
      fileSize: file.size,
      pages,
      copies,
      colorMode,
      sides,
      paper,
      binding,
      delivery,
      instructions: body.instructions,
      total: quote.total,
      payment: body.payment,
      clientToken,
    })
    db.attachFile(file.id, order.id, client.id)

    const publicOrder = orderView({ ...order, clientToken }, false)
    notify('order:created', publicOrder)
    notify('files:changed', db.stats())
    return res.status(201).json({ ok: true, order: publicOrder, clientToken })
  })

  app.get('/api/orders/:id', (req, res) => {
    const order = db.getOrder(req.params.id)
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' })
    const token = String(req.query.token || req.headers['x-order-token'] || '')
    if (order.clientToken && token !== order.clientToken) {
      return res.status(401).json({ error: 'Accès à cette commande non autorisé.' })
    }
    return res.json({ order: orderView(order) })
  })

  app.get('/api/client/overview', requireClient, (req, res) => {
    const clientId = req.client.clientId
    const orders = db.listOrdersByClient(clientId).map((order) => orderView(order))
    const files = db.listFilesByClient(clientId).map((file) => ({
      ...file,
      uploadedAtIso: new Date(file.uploadedAt).toISOString(),
      stage: file.orderStatus != null ? ORDER_STAGES[file.orderStatus]?.label || '' : '',
    }))
    return res.json({ client: db.getClient(clientId), orders, files })
  })

  app.get('/api/client/files/:id/download', requireClient, (req, res) => {
    const file = db.getFile(req.params.id)
    if (!file || file.clientId !== req.client.clientId) {
      return res.status(404).json({ error: 'Fichier introuvable.' })
    }
    const base = path.resolve(db.uploadDir)
    const full = path.resolve(base, file.storedAs)
    if (!full.startsWith(base) || !fs.existsSync(full)) {
      return res.status(404).json({ error: 'Fichier introuvable sur le disque.' })
    }
    return res.download(full, file.originalName)
  })

  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    res.json({ orders: db.listOrders().map((order) => orderView(order)) })
  })

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const order = db.updateOrderStatus(req.params.id, req.body?.status)
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' })
    const view = orderView(order)
    notify('order:updated', view)
    return res.json({ ok: true, order: view })
  })

  app.get('/api/admin/files', requireAdmin, (_req, res) => {
    res.json({
      files: db.listFiles().map((file) => ({
        ...file,
        uploadedAtIso: new Date(file.uploadedAt).toISOString(),
      })),
      stats: db.stats(),
    })
  })

  app.get('/api/admin/files/:id/download', requireAdmin, (req, res) => {
    const file = db.getFile(req.params.id)
    if (!file) return res.status(404).json({ error: 'Fichier introuvable.' })
    const base = path.resolve(db.uploadDir)
    const full = path.resolve(base, file.storedAs)
    if (!full.startsWith(base) || !fs.existsSync(full)) {
      return res.status(404).json({ error: 'Fichier introuvable sur le disque.' })
    }
    return res.download(full, file.originalName)
  })

  app.get('/api/admin/stats', requireAdmin, (_req, res) => {
    res.json({ stats: db.stats() })
  })

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const settings = db.updateSettings(req.body || {})
    notify('settings:updated', settings)
    return res.json({ ok: true, settings })
  })

  app.post('/api/admin/reset', requireAdmin, (_req, res) => {
    db.resetOperationalData()
    notify('orders:reset', {})
    notify('files:changed', db.stats())
    return res.json({ ok: true })
  })

  app.use((error, _req, res, next) => {
    if (!error) return next()
    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      const message = error.code === 'LIMIT_FILE_SIZE' ? 'Fichier trop lourd (50 Mo max).' : 'Envoi du fichier impossible.'
      return res.status(status).json({ error: message })
    }
    return res.status(error.status || 500).json({ error: error.message || 'Erreur serveur.' })
  })

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Route API inconnue.' })
  })

  if (distDir && fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false, maxAge: '1h' }))
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'))
    })
  } else {
    app.get('/', (_req, res) => {
      res
        .status(200)
        .type('text/plain')
        .send('ArcAngePrint API en ligne. Lancez `npm run build` pour générer l’application, puis `npm start`.')
    })
  }

  return app
}
