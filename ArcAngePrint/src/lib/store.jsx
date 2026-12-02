import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { StoreContext } from './store-context.js'
import { DEFAULT_RATES } from './constants.js'

const CHAT_KEY = 'arcangeprint:chat:v1'
const CLIENT_KEY = 'arcangeprint:client:v1'
const CLIENT_TOKEN_KEY = 'arcangeprint:client-token:v1'
const ORDERS_KEY = 'arcangeprint:orders:v1'
const TOKEN_KEY = 'arcangeprint:admin-token'
const MAX_LOCAL_MESSAGES = 300

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* quota or private mode */
  }
}

function buildMessage({ id, sender, text, name, orderId: linkedOrder = null, kind = 'text', at }) {
  return {
    id: id || `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sender,
    text,
    name: name ?? (sender === 'admin' ? 'Le comptoir' : sender === 'system' ? 'ArcAngePrint' : 'Client'),
    orderId: linkedOrder,
    kind,
    at: at || Date.now(),
  }
}

function initialChat() {
  const stored = readJson(CHAT_KEY, null)
  if (Array.isArray(stored)) return stored
  return [
    buildMessage({
      id: 'm_welcome',
      sender: 'system',
      text: 'Bienvenue chez ArcAngePrint. L’historique des messages reste sur cet appareil, comme sur WhatsApp.',
    }),
  ]
}

function readToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || null
  } catch {
    return null
  }
}

function authHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function readClient() {
  return readJson(CLIENT_KEY, null)
}

function readClientToken() {
  return readJson(CLIENT_TOKEN_KEY, null)
}

function writeClientToken(token) {
  if (token) writeJson(CLIENT_TOKEN_KEY, token)
  else clearClientToken()
}

function clearClientToken() {
  try {
    localStorage.removeItem(CLIENT_TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

function readOwnOrders() {
  const stored = readJson(ORDERS_KEY, [])
  return Array.isArray(stored) ? stored.filter((item) => item && item.id && item.clientToken) : []
}

function mergeOrders(remoteOrders, localOrders) {
  const byId = new Map(localOrders.map((order) => [order.id, order]))
  for (const order of remoteOrders) {
    byId.set(order.id, { ...byId.get(order.id), ...order })
  }
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(() => ({
    energyMode: 'normal',
    rates: { ...DEFAULT_RATES },
    admin: false,
    adminToken: readToken(),
    client: readClient(),
    clientToken: readClientToken(),
    orders: readOwnOrders(),
    ownOrders: readOwnOrders(),
    clientFiles: [],
    files: [],
    stats: null,
    messages: initialChat(),
  }))

  const stateRef = useRef(state)
  const socketRef = useRef(null)
  const settingsLoadedRef = useRef(false)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const loadAdminData = useCallback(async () => {
    const token = readToken()
    if (!token) throw new Error('no-token')
    const [ordersRes, filesRes] = await Promise.all([
      fetch('/api/admin/orders', { headers: authHeaders(token) }),
      fetch('/api/admin/files', { headers: authHeaders(token) }),
    ])
    if (ordersRes.status === 401 || filesRes.status === 401) throw new Error('unauthorized')
    if (!ordersRes.ok || !filesRes.ok) throw new Error('server')
    const ordersData = await ordersRes.json()
    const filesData = await filesRes.json()
    setState((prev) => ({
      ...prev,
      admin: true,
      adminToken: token,
      orders: Array.isArray(ordersData.orders) ? ordersData.orders : prev.orders,
      files: Array.isArray(filesData.files) ? filesData.files : [],
      stats: filesData.stats || null,
    }))
  }, [])

  useEffect(() => {
    fetch('/api/config')
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.settings) {
          settingsLoadedRef.current = true
          setState((prev) => ({
            ...prev,
            energyMode: data.settings.energyMode,
            rates: { ...DEFAULT_RATES, ...data.settings.rates },
          }))
        }
      })
      .catch(() => {})
  }, [])

  const refreshOwnOrders = useCallback(async () => {
    const stored = readOwnOrders()
    if (!stored.length) return
    const refreshed = await Promise.all(
      stored.map(async (order) => {
        if (!order.clientToken) return order
        try {
          const response = await fetch(
            `/api/orders/${encodeURIComponent(order.id)}?token=${encodeURIComponent(order.clientToken)}`,
          )
          if (!response.ok) return order
          const data = await response.json()
          return data.order ? { ...data.order, clientToken: order.clientToken } : order
        } catch {
          return order
        }
      }),
    )
    setState((prev) => ({ ...prev, ownOrders: refreshed, orders: prev.admin ? prev.orders : refreshed }))
  }, [])

  const loadClientData = useCallback(async (token = readClientToken()) => {
    if (!token) return
    try {
      const response = await fetch('/api/client/overview', { headers: authHeaders(token) })
      if (response.status === 401) {
        clearClientToken()
        setState((prev) => ({ ...prev, clientToken: null, clientFiles: [] }))
        return
      }
      if (!response.ok) return
      const data = await response.json()
      setState((prev) => {
        const remoteOrders = Array.isArray(data.orders) ? data.orders : []
        const ownOrders = mergeOrders(remoteOrders, prev.ownOrders)
        return {
          ...prev,
          client: prev.client || data.client || null,
          ownOrders,
          clientFiles: Array.isArray(data.files) ? data.files : [],
          orders: prev.admin ? prev.orders : ownOrders,
        }
      })
    } catch {
      /* serveur injoignable : on garde les données locales */
    }
  }, [])

  useEffect(() => {
    refreshOwnOrders()
  }, [refreshOwnOrders])

  useEffect(() => {
    if (state.clientToken && state.client) loadClientData(state.clientToken)
  }, [state.clientToken, state.client, loadClientData])

  useEffect(() => {
    if (!state.adminToken) return
    loadAdminData().catch(() => {
      try {
        sessionStorage.removeItem(TOKEN_KEY)
      } catch {
        /* ignore */
      }
      setState((prev) => ({ ...prev, admin: false, adminToken: null }))
    })
  }, [state.adminToken, loadAdminData])

  useEffect(() => {
    const socket = io(import.meta.env.VITE_SOCKET_URL || undefined, {
      auth: { token: state.adminToken || undefined },
      reconnectionAttempts: 6,
      timeout: 6000,
    })
    socketRef.current = socket

    socket.on('chat:message', (message) => {
      setState((prev) => {
        if (prev.messages.some((item) => item.id === message.id)) return prev
        const messages = [...prev.messages, message].slice(-MAX_LOCAL_MESSAGES)
        writeJson(CHAT_KEY, messages)
        return { ...prev, messages }
      })
    })

    socket.on('settings:updated', (settings) => {
      if (!settings) return
      setState((prev) => ({
        ...prev,
        energyMode: settings.energyMode || prev.energyMode,
        rates: { ...DEFAULT_RATES, ...settings.rates },
      }))
    })

    socket.on('order:updated', (order) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((item) => (item.id === order.id ? { ...item, ...order } : item)),
      }))
      const current = stateRef.current
      if (!current.admin && current.clientToken && current.clientFiles.some((file) => file.orderId === order.id)) {
        loadClientData(current.clientToken)
      }
    })

    socket.on('order:created', () => {
      if (stateRef.current.admin) loadAdminData().catch(() => {})
      else if (stateRef.current.clientToken) loadClientData(stateRef.current.clientToken)
    })

    socket.on('files:changed', (stats) => {
      if (stateRef.current.admin) {
        setState((prev) => ({ ...prev, stats: stats || prev.stats }))
        return
      }
      if (stateRef.current.clientToken) loadClientData(stateRef.current.clientToken)
    })

    socket.on('orders:reset', () => {
      if (stateRef.current.admin) loadAdminData().catch(() => {})
      else if (stateRef.current.clientToken) {
        setState((prev) => ({ ...prev, ownOrders: [], orders: [], clientFiles: [] }))
      }
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [state.adminToken, loadAdminData, loadClientData])

  useEffect(() => {
    writeJson(ORDERS_KEY, state.ownOrders)
  }, [state.ownOrders])

  useEffect(() => {
    writeJson(CLIENT_KEY, state.client)
  }, [state.client])

  const setEnergyMode = useCallback(async (mode) => {
    if (!['normal', 'backup', 'suspended'].includes(mode)) return false
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders(readToken()) },
        body: JSON.stringify({ energyMode: mode }),
      })
      if (!response.ok) return false
      const data = await response.json()
      setState((prev) => ({
        ...prev,
        energyMode: data.settings.energyMode,
        rates: { ...DEFAULT_RATES, ...data.settings.rates },
      }))
      return true
    } catch {
      return false
    }
  }, [])

  const updateRates = useCallback(async (patch) => {
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders(readToken()) },
        body: JSON.stringify({ rates: { ...stateRef.current.rates, ...patch } }),
      })
      if (!response.ok) return false
      const data = await response.json()
      setState((prev) => ({ ...prev, rates: { ...DEFAULT_RATES, ...data.settings.rates } }))
      return true
    } catch {
      return false
    }
  }, [])

  const resetRates = useCallback(async () => updateRates({ ...DEFAULT_RATES }), [updateRates])

  const loginClient = useCallback(async (profile) => {
    const client = {
      name: (profile.name || 'Client atelier').trim(),
      phone: (profile.phone || '').trim(),
      project: (profile.project || '').trim(),
    }

    let token = null
    let serverClient = null
    try {
      const response = await fetch('/api/auth/client', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: client.name, phone: client.phone }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { ok: false, error: data?.error || 'Connexion impossible. Réessayez.' }
      }
      token = data?.token || null
      serverClient = data?.client || null
    } catch {
      /* serveur injoignable : on garde une connexion locale */
    }

    writeClientToken(token)

    setState((prev) => {
      const nextClient = { ...client, ...(serverClient || {}) }
      const already = prev.client && prev.client.phone === nextClient.phone
      const messages = already
        ? prev.messages
        : [
            ...prev.messages,
            buildMessage({
              sender: 'system',
              text: `Bonjour ${nextClient.name}, votre espace est prêt. Écrivez-nous ici ou suivez votre tirage.`,
            }),
          ].slice(-MAX_LOCAL_MESSAGES)
      writeJson(CHAT_KEY, messages)
      return { ...prev, client: nextClient, clientToken: token, clientFiles: [], messages }
    })

    return { ok: true }
  }, [])

  const logoutClient = useCallback(() => {
    clearClientToken()
    setState((prev) => ({ ...prev, client: null, clientToken: null, clientFiles: [] }))
  }, [])

  const loginAdmin = useCallback(
    async (password) => {
      try {
        const response = await fetch('/api/auth/admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        })
        if (!response.ok) return false
        const data = await response.json()
        if (!data?.token) return false
        try {
          sessionStorage.setItem(TOKEN_KEY, data.token)
        } catch {
          /* ignore */
        }
        setState((prev) => ({ ...prev, admin: true, adminToken: data.token }))
        await loadAdminData().catch(() => {})
        return true
      } catch {
        return false
      }
    },
    [loadAdminData],
  )

  const logoutAdmin = useCallback(() => {
    try {
      sessionStorage.removeItem(TOKEN_KEY)
    } catch {
      /* ignore */
    }
    setState((prev) => ({ ...prev, admin: false, adminToken: null, orders: prev.ownOrders, files: [], stats: null }))
  }, [])

  const createOrder = useCallback(async (draft) => {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileId: draft.fileId,
        clientName: draft.client || stateRef.current.client?.name,
        phone: draft.phone || stateRef.current.client?.phone,
        pages: draft.pages,
        copies: draft.copies,
        colorMode: draft.colorMode,
        sides: draft.sides,
        paper: draft.paper,
        binding: draft.binding,
        delivery: draft.delivery,
        instructions: draft.instructions,
        payment: draft.payment,
      }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.order) {
      throw new Error(data.error || 'La commande n’a pas pu être enregistrée.')
    }
    const stored = { ...data.order, clientToken: data.clientToken }
    setState((prev) => {
      const ownOrders = [stored, ...prev.ownOrders.filter((item) => item.id !== stored.id)]
      const messages = [
        ...prev.messages,
        buildMessage({
          sender: 'system',
          text: `Commande ${stored.id} enregistrée : ${stored.file}, ${stored.pages} pages × ${stored.copies}. On s’en occupe.`,
          orderId: stored.id,
          kind: 'order',
        }),
      ].slice(-MAX_LOCAL_MESSAGES)
      writeJson(CHAT_KEY, messages)
      return {
        ...prev,
        ownOrders,
        messages,
        orders: prev.admin ? prev.orders : ownOrders,
      }
    })
    const clientToken = readClientToken()
    if (clientToken) loadClientData(clientToken)
    return stored
  }, [loadClientData])

  const setOrderStatus = useCallback(async (id, status) => {
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders(readToken()) },
        body: JSON.stringify({ status }),
      })
      if (!response.ok) return false
      const data = await response.json()
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((item) => (item.id === id ? { ...item, ...data.order } : item)),
      }))
      return true
    } catch {
      return false
    }
  }, [])

  const advanceOrder = useCallback(
    async (id) => {
      const order = stateRef.current.orders.find((item) => item.id === id)
      if (!order) return false
      const next = Math.min(5, (Number(order.status) || 0) + 1)
      return setOrderStatus(id, next)
    },
    [setOrderStatus],
  )

  const addMessage = useCallback((payload) => {
    const message = buildMessage(payload)
    setState((prev) => {
      if (prev.messages.some((item) => item.id === message.id)) return prev
      const messages = [...prev.messages, message].slice(-MAX_LOCAL_MESSAGES)
      writeJson(CHAT_KEY, messages)
      return { ...prev, messages }
    })
    if (message.sender !== 'system' && socketRef.current?.connected) {
      socketRef.current.emit('chat:message', {
        id: message.id,
        text: message.text,
        name: message.name,
        orderId: message.orderId,
      })
    }
    return message
  }, [])

  const resetDemo = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/reset', {
        method: 'POST',
        headers: authHeaders(readToken()),
      })
      if (!response.ok) return false
      await loadAdminData().catch(() => {})
      return true
    } catch {
      return false
    }
  }, [loadAdminData])

  const refreshAdmin = useCallback(async () => {
    await loadAdminData()
  }, [loadAdminData])

  const refreshClient = useCallback(async () => {
    await loadClientData()
  }, [loadClientData])

  const value = useMemo(
    () => ({
      state,
      setEnergyMode,
      updateRates,
      resetRates,
      loginClient,
      logoutClient,
      loginAdmin,
      logoutAdmin,
      createOrder,
      advanceOrder,
      setOrderStatus,
      addMessage,
      resetDemo,
      refreshAdmin,
      refreshClient,
    }),
    [
      state,
      setEnergyMode,
      updateRates,
      resetRates,
      loginClient,
      logoutClient,
      loginAdmin,
      logoutAdmin,
      createOrder,
      advanceOrder,
      setOrderStatus,
      addMessage,
      resetDemo,
      refreshAdmin,
      refreshClient,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
