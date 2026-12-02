import { BINDING_OPTIONS, DELIVERY_OPTIONS, PAPER_OPTIONS } from './constants.js'

const clamp = (value, min, max) => Math.min(max, Math.max(min, Math.round(Number(value) || min)))

export function computeQuote({
  pages = 1,
  copies = 1,
  colorMode = 'bw',
  sides = 'simple',
  paper = 'standard',
  binding = 'none',
  delivery = 'pickup',
  rates,
  energyMode = 'normal',
}) {
  const safePages = clamp(pages, 1, 2000)
  const safeCopies = clamp(copies, 1, 1000)

  const paperCfg = PAPER_OPTIONS.find((p) => p.id === paper) ?? PAPER_OPTIONS[0]
  const bindingCfg = BINDING_OPTIONS.find((b) => b.id === binding) ?? BINDING_OPTIONS[0]
  const deliveryCfg = DELIVERY_OPTIONS.find((d) => d.id === delivery) ?? DELIVERY_OPTIONS[0]

  const baseNormal = colorMode === 'color' ? rates.color : rates.bw
  const baseBackup = colorMode === 'color' ? rates.colorBackup : rates.bwBackup
  const basePerPage = energyMode === 'backup' ? baseBackup : baseNormal
  const perPage = basePerPage

  const printTotal = basePerPage * safePages * safeCopies
  const paperTotal = 0
  const coverTotal = 0
  const bindingPrice = 0
  const bindingTotal = 0
  const energyTotal = 0
  const deliveryTotal = deliveryCfg.priceKey ? (rates[deliveryCfg.priceKey] ?? 0) : 0

  const subtotal = printTotal
  const total = subtotal + deliveryTotal

  const printMinutes = Math.ceil((safePages * safeCopies) / 24)
  const bindingMinutes = bindingCfg.id === 'none' ? 0 : Math.ceil(safeCopies / 10)
  const minutes = Math.max(6, printMinutes + bindingMinutes + 4)
  const sheets = Math.ceil(safePages / (sides === 'duplex' ? 2 : 1)) * safeCopies

  return {
    safePages,
    safeCopies,
    paperCfg,
    bindingCfg,
    deliveryCfg,
    basePerPage,
    surchargePerPage: 0,
    perPage,
    printTotal,
    paperTotal,
    coverTotal,
    bindingPrice,
    bindingTotal,
    energyTotal,
    deliveryTotal,
    subtotal,
    total,
    minutes,
    sheets,
  }
}

export function orderId() {
  const n = Math.floor(1000 + Math.random() * 9000)
  return `AP-${n}`
}

export function estimatePagesFromFile(file) {
  if (!file) return 1
  const byKb = Math.round((file.size || 0) / 62)
  return clamp(byKb, 1, 60)
}
