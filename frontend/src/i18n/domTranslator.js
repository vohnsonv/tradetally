import ptBR from './phrases/pt-BR.json'
import es from './phrases/es.json'

const PHRASE_MAPS = {
  'pt-BR': ptBR,
  es
}

const PATTERN_RULES = {
  'pt-BR': [
    [/^(\d+)\s+trades?$/i, '$1 operações'],
    [/^(\d+)\s+days?$/i, '$1 dias'],
    [/^Step (\d+) of (\d+)$/i, 'Passo $1 de $2'],
    [/^refresh in (\d+)s$/i, 'atualiza em $1s'],
    [/^(\d+) filters? active$/i, (_, n) => `${n} ${Number(n) === 1 ? 'filtro ativo' : 'filtros ativos'}`],
    [/^Next:\s*(.+)$/i, 'Próximo: $1'],
    [/^Viewing:\s*(.+)$/i, 'Visualizando: $1'],
    [/^Date range:\s*(.+)$/i, 'Período: $1'],
    [/^(\d+)\s+selected$/i, '$1 selecionados'],
    [/^Processed (\d+) rows? from CSV \(detected as ([^)]+)\)$/i, 'Processadas $1 linhas do CSV (detectado como $2)'],
    [/^Processed (\d+) rows? from CSV$/i, 'Processadas $1 linhas do CSV'],
    [/^(\d+)\s+achievements? unlocked$/i, (_, n) => `${n} ${Number(n) === 1 ? 'conquista desbloqueada' : 'conquistas desbloqueadas'}`],
    [/^\+(\d+)\s+more$/i, '+$1 mais'],
    [/^This import\s*·\s*(\d+) closed trades?$/i, (_, n) => `Esta importação · ${n} ${Number(n) === 1 ? 'operação encerrada' : 'operações encerradas'}`],
    [/^Entries around (.+?) cost you (.+)$/i, 'Entradas por volta de $1 custaram $2'],
    [/^(\d+) trades? opened during the (.+?) hour \(([^)]+) win rate\) in this import \((\d+) closed trades?\)\.?$/i, '$1 operações abertas no horário de $2 ($3 de taxa de acerto) nesta importação ($4 operações encerradas).'],
    [/^(\d+)\s+active\s*\/\s*(\d+)\s+archived$/i, '$1 ativas / $2 arquivadas'],
    [/^Account:\s*(.+)$/i, 'Conta: $1'],
    [/^(\d+\/\d+)\s+trades$/i, '$1 operações'],
    [/^(\d+)\s+trades? in the last (\d+) days?$/i, '$1 operações nos últimos $2 dias'],
    [/^Win rate ([^.]+)\.\s*Avg win ([^,]+),\s*avg loss ([^.]+)\.\s*Tag setups on your trades so the card can tell you which ones are working\.$/i, 'Taxa de acerto $1. Ganho médio $2, perda média $3. Adicione setups às suas operações para ver quais estão funcionando.'],
    [/^(\d+)\s+win days?\s*·\s*(\d+)\s+loss days?\s*·\s*(\d+)\s+BE days?$/i, '$1 dias de ganho · $2 dias de perda · $3 dias de empate'],
    [/^Last (\d+) days?$/i, 'Últimos $1 dias'],
    [/^winning days? in a row$/i, 'dias seguidos de ganho'],
    [/^losing days? in a row$/i, 'dias seguidos de perda'],
    [/^·\s*(\d+(?:[.,]\d+)?)\s+sh$/i, '· $1 cts'],
    [/^(\d+) red\s*·\s*(\d+) amber\s*·\s*(\d+) green\.\s*Caution:\s*several measures are stretched$/i, '$1 vermelho · $2 atenção · $3 verde. Atenção: vários indicadores estão esticados'],
    [/^(\d+) red\s*·\s*(\d+) amber\s*·\s*(\d+) green\.?(.*)$/i, '$1 vermelho · $2 atenção · $3 verde.$4'],
    [/^(\d+(?:\.\d+)?)%\s+of GDP$/i, '$1% do PIB'],
    [/^([\d.]+)\s+vs\s+~([\d.]+)\s+long-run mean$/i, '$1 vs ~$2 média histórica'],
    [/^(\+?-?[\d.]+)\s+spread$/i, 'spread de $1'],
    [/^(\d+)(?:st|nd|rd|th)\s+percentile of its ~(\d+)y range$/i, 'percentil $1 da faixa de ~$2 anos'],
    [/^([\d.]+)\s+\(low - complacency risk\)$/i, '$1 (baixo - risco de complacência)'],
    [/^([\d.]+%)\s+over Treasuries$/i, '$1 acima dos Treasuries'],
    [/^Macro context, not a trade signal\.\s*Updated\s*(.+)$/i, 'Contexto macro, não é sinal de trade. Atualizado em $1']
  ],
  es: [
    [/^(\d+)\s+trades?$/i, '$1 operaciones'],
    [/^(\d+)\s+days?$/i, '$1 días'],
    [/^Step (\d+) of (\d+)$/i, 'Paso $1 de $2'],
    [/^refresh in (\d+)s$/i, 'actualiza en $1s'],
    [/^(\d+) filters? active$/i, (_, n) => `${n} ${Number(n) === 1 ? 'filtro activo' : 'filtros activos'}`],
    [/^Next:\s*(.+)$/i, 'Siguiente: $1'],
    [/^Viewing:\s*(.+)$/i, 'Viendo: $1'],
    [/^Date range:\s*(.+)$/i, 'Período: $1'],
    [/^(\d+)\s+selected$/i, '$1 seleccionados']
  ]
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'INPUT', 'SVG'])
const ATTRS = ['placeholder', 'title', 'aria-label']

const originalTextMap = new WeakMap()
const lastAppliedTextMap = new WeakMap()
const originalAttrMap = new WeakMap()

let currentLocale = 'en'
let observer = null
let pendingNodes = new Set()
let flushScheduled = false

function translatePhrase(raw, targetLocale) {
  if (!raw || typeof raw !== 'string') return raw
  if (targetLocale === 'en') return raw

  const map = PHRASE_MAPS[targetLocale]
  if (!map) return raw

  const leading = raw.match(/^\s*/)?.[0] || ''
  const trailing = raw.match(/\s*$/)?.[0] || ''
  const core = raw.slice(leading.length, raw.length - trailing.length)
  if (!core) return raw

  // Normalize internal whitespace for lookup
  const normalized = core.replace(/\s+/g, ' ')

  if (Object.prototype.hasOwnProperty.call(map, normalized)) {
    return `${leading}${map[normalized]}${trailing}`
  }

  const rules = PATTERN_RULES[targetLocale] || []
  for (const [regex, replacement] of rules) {
    if (regex.test(normalized)) {
      return `${leading}${normalized.replace(regex, replacement)}${trailing}`
    }
  }

  return raw
}

function shouldSkipElement(el) {
  if (!el || el.nodeType !== 1) return false
  if (SKIP_TAGS.has(el.tagName)) return true
  if (el.closest?.('[data-no-translate]')) return true
  return false
}

function processTextNode(node) {
  const parent = node.parentElement
  if (!parent || shouldSkipElement(parent)) return

  const current = node.data
  if (!current || !current.trim()) return

  if (lastAppliedTextMap.get(node) === current) return

  // Record original English text if not yet stored or if Vue updated the node
  if (!originalTextMap.has(node) || currentLocale === 'en') {
    originalTextMap.set(node, current)
  } else {
    // Vue replaced the text with a new English string while in non-English mode
    const prevOrig = originalTextMap.get(node)
    if (current !== translatePhrase(prevOrig, currentLocale)) {
      originalTextMap.set(node, current)
    }
  }

  const source = originalTextMap.get(node)
  const target = currentLocale === 'en' ? source : translatePhrase(source, currentLocale)

  if (target !== current) {
    lastAppliedTextMap.set(node, target)
    node.data = target
  }
}

function processElementAttrs(el) {
  if (shouldSkipElement(el)) return

  let store = originalAttrMap.get(el)
  if (!store) {
    store = {}
    originalAttrMap.set(el, store)
  }

  for (const attr of ATTRS) {
    if (!el.hasAttribute(attr)) continue
    const current = el.getAttribute(attr)
    if (!current || !current.trim()) continue

    if (!(attr in store)) {
      store[attr] = current
    } else if (currentLocale === 'en' && current !== store[attr]) {
      store[attr] = current
    } else if (currentLocale !== 'en' && current !== translatePhrase(store[attr], currentLocale)) {
      store[attr] = current
    }

    const source = store[attr]
    const target = currentLocale === 'en' ? source : translatePhrase(source, currentLocale)
    if (target !== current) {
      el.setAttribute(attr, target)
    }
  }
}

function walkAndTranslate(root) {
  if (!root) return
  if (root.nodeType === 3) {
    processTextNode(root)
    return
  }
  if (root.nodeType !== 1) return
  if (shouldSkipElement(root)) return

  processElementAttrs(root)

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  let current
  while ((current = walker.nextNode())) {
    if (current.nodeType === 3) {
      processTextNode(current)
    } else if (current.nodeType === 1) {
      processElementAttrs(current)
    }
  }
}

function scheduleFlush() {
  if (flushScheduled) return
  flushScheduled = true
  requestAnimationFrame(() => {
    flushScheduled = false
    const nodes = Array.from(pendingNodes)
    pendingNodes.clear()
    for (const n of nodes) {
      if (n.isConnected) walkAndTranslate(n)
    }
  })
}

export function setDomTranslatorLocale(nextLocale) {
  currentLocale = nextLocale || 'en'
  if (typeof document === 'undefined') return
  const root = document.getElementById('app') || document.body
  if (root) walkAndTranslate(root)
}

export function initDomTranslator(initialLocale) {
  if (typeof document === 'undefined') return
  currentLocale = initialLocale || 'en'

  const root = document.getElementById('app') || document.body
  if (!root) return

  if (currentLocale !== 'en') {
    walkAndTranslate(root)
  }

  if (observer) observer.disconnect()
  observer = new MutationObserver((mutations) => {
    if (currentLocale === 'en') return
    for (const m of mutations) {
      if (m.type === 'characterData') {
        if (lastAppliedTextMap.get(m.target) !== m.target.data) {
          pendingNodes.add(m.target)
        }
      } else if (m.type === 'childList') {
        for (const added of m.addedNodes) {
          pendingNodes.add(added)
        }
      } else if (m.type === 'attributes') {
        pendingNodes.add(m.target)
      }
    }
    if (pendingNodes.size > 0) scheduleFlush()
  })

  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRS
  })
}
