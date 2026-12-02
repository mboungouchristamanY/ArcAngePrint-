import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { DEFAULT_RATES, ORDER_STAGES } from '../src/lib/constants.js'

const DB_VERSION = 1

export const DEFAULT_SETTINGS = {
  energyMode: 'normal',
  rates: { ...DEFAULT_RATES },
}

function emptyData() {
  return {
    version: DB_VERSION,
    meta: { lastOrderNumber: 0 },
    settings: { ...DEFAULT_SETTINGS, rates: { ...DEFAULT_SETTINGS.rates } },
    clients: {},
    files: {},
    orders: {},
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function normalizeRates(input) {
  const next = {}
  for (const key of Object.keys(DEFAULT_RATES)) {
    const value = Number(input?.[key])
    next[key] = Number.isFinite(value) && value >= 0 ? Math.round(value) : DEFAULT_RATES[key]
  }
  return next
}

function normalizeSettings(input) {
  const energyMode = ['normal', 'backup', 'suspended'].includes(input?.energyMode)
    ? input.energyMode
    : 'normal'
  return { energyMode, rates: normalizeRates(input?.rates) }
}

export function createDb(dataFile, uploadDir) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true })
  fs.mkdirSync(uploadDir, { recursive: true })

  let data = load()

  function migrate(raw) {
    const base = emptyData()
    if (!raw || typeof raw !== 'object') return base
    return {
      version: DB_VERSION,
      meta: { ...base.meta, ...(raw.meta || {}) },
      settings: normalizeSettings(raw.settings),
      clients: raw.clients && typeof raw.clients === 'object' ? raw.clients : {},
      files: raw.files && typeof raw.files === 'object' ? raw.files : {},
      orders: raw.orders && typeof raw.orders === 'object' ? raw.orders : {},
    }
  }

  function load() {
    try {
      const raw = JSON.parse(fs.readFileSync(dataFile, 'utf8'))
      return migrate(raw)
    } catch {
      const fresh = emptyData()
      persist(fresh)
      return fresh
    }
  }

  function persist(next = data) {
    const tmp = `${dataFile}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2))
    fs.renameSync(tmp, dataFile)
  }

  function getSettings() {
    return clone(data.settings)
  }

  function updateSettings(patch) {
    data.settings = normalizeSettings({ ...data.settings, ...patch })
    persist()
    return getSettings()
  }

  function nextOrderNumber() {
    data.meta.lastOrderNumber = Number(data.meta.lastOrderNumber || 0) + 1
    return data.meta.lastOrderNumber
  }

  function makeOrderId() {
    const year = new Date().getFullYear()
    return `AP-${year}-${String(nextOrderNumber()).padStart(4, '0')}`
  }

  function clientIdFor(phone, fallbackName) {
    const digits = String(phone || '').replace(/\D/g, '')
    if (digits) return `c_${createHash('sha256').update(digits).digest('hex').slice(0, 12)}`
    return `c_${createHash('sha256').update(`${fallbackName}-${randomUUID()}`).digest('hex').slice(0, 12)}`
  }

  function upsertClient({ name, phone }) {
    const id = clientIdFor(phone, name)
    const existing = data.clients[id]
    const client = {
      id,
      name: String(name || existing?.name || 'Client atelier').trim().slice(0, 80),
      phone: String(phone || existing?.phone || '').trim().slice(0, 30),
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now(),
    }
    data.clients[id] = client
    persist()
    return clone(client)
  }

  function clientIdForPhone(phone) {
    return clientIdFor(phone, '')
  }

  function getClient(id) {
    const client = data.clients[id]
    return client ? clone(client) : null
  }

  function addFile(meta) {
    const file = {
      id: meta.id || `f_${randomUUID()}`,
      storedAs: meta.storedAs,
      originalName: String(meta.originalName || 'fichier').slice(0, 200),
      mime: String(meta.mime || 'application/octet-stream'),
      size: Number(meta.size) || 0,
      sha256: meta.sha256 || null,
      uploadedAt: Date.now(),
      clientId: meta.clientId || null,
      orderId: null,
    }
    data.files[file.id] = file
    persist()
    return clone(file)
  }

  function getFile(id) {
    const file = data.files[id]
    return file ? clone(file) : null
  }

  function attachFile(fileId, orderId, clientId) {
    const file = data.files[fileId]
    if (!file) return null
    file.orderId = orderId
    file.clientId = clientId
    persist()
    return clone(file)
  }

  function createOrder(order) {
    const now = Date.now()
    const record = {
      id: makeOrderId(),
      clientId: order.clientId,
      client: order.client,
      phone: order.phone,
      fileId: order.fileId,
      file: order.file,
      fileSize: Number(order.fileSize) || 0,
      pages: order.pages,
      copies: order.copies,
      colorMode: order.colorMode,
      sides: order.sides,
      paper: order.paper,
      binding: order.binding,
      delivery: order.delivery,
      instructions: String(order.instructions || '').slice(0, 1000),
      total: Number(order.total) || 0,
      status: 0,
      payment: order.payment || 'MTN Mobile Money',
      clientToken: order.clientToken,
      createdAt: now,
      updatedAt: now,
    }
    data.orders[record.id] = record
    persist()
    return clone(record)
  }

  function getOrder(id) {
    const order = data.orders[id]
    return order ? clone(order) : null
  }

  function publicOrder(order) {
    if (!order) return null
    const { clientToken: _clientToken, ...rest } = order
    return { ...rest, stage: ORDER_STAGES[rest.status]?.label || '' }
  }

  function listOrders() {
    return Object.values(data.orders)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((order) => clone(order))
  }

  function listOrdersByClient(clientId) {
    return Object.values(data.orders)
      .filter((order) => order.clientId === clientId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((order) => clone(order))
  }

  function updateOrderStatus(id, status) {
    const order = data.orders[id]
    if (!order) return null
    const max = ORDER_STAGES.length - 1
    order.status = Math.max(0, Math.min(max, Number(status) || 0))
    order.updatedAt = Date.now()
    persist()
    return clone(order)
  }

  function listFiles() {
    return Object.values(data.files)
      .sort((a, b) => b.uploadedAt - a.uploadedAt)
      .map((file) => {
        const order = file.orderId ? data.orders[file.orderId] : null
        const client = file.clientId ? data.clients[file.clientId] : null
        return {
          ...clone(file),
          clientName: client?.name || order?.client || null,
          clientPhone: client?.phone || order?.phone || null,
          price: order?.total ?? null,
          orderStatus: order ? order.status : null,
        }
      })
  }

  function listFilesByClient(clientId) {
    return Object.values(data.files)
      .filter((file) => file.clientId === clientId)
      .sort((a, b) => b.uploadedAt - a.uploadedAt)
      .map((file) => {
        const order = file.orderId ? data.orders[file.orderId] : null
        return {
          ...clone(file),
          price: order?.total ?? null,
          orderStatus: order ? order.status : null,
        }
      })
  }

  function stats() {
    const files = Object.values(data.files)
    return {
      orders: Object.keys(data.orders).length,
      clients: Object.keys(data.clients).length,
      files: files.length,
      bytes: files.reduce((sum, file) => sum + (Number(file.size) || 0), 0),
    }
  }

  function resetOperationalData() {
    for (const file of Object.values(data.files)) {
      try {
        fs.rmSync(path.join(uploadDir, file.storedAs), { force: true })
      } catch {
        /* ignore */
      }
    }
    data.orders = {}
    data.files = {}
    data.clients = {}
    data.meta.lastOrderNumber = 0
    persist()
  }

  return {
    getSettings,
    updateSettings,
    upsertClient,
    clientIdForPhone,
    getClient,
    addFile,
    getFile,
    attachFile,
    createOrder,
    getOrder,
    publicOrder,
    listOrders,
    listOrdersByClient,
    updateOrderStatus,
    listFiles,
    listFilesByClient,
    stats,
    resetOperationalData,
    uploadDir,
  }
}
