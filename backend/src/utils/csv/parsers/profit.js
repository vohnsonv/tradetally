const { parseGenericTransactions } = require('./generic');
const { cleanString } = require('../shared');

/**
 * Parse Brazilian formatted number strings such as "R$ 169.392,43" or "37".
 */
function parseBrazilianNumber(raw, fallback = null) {
  if (raw === null || raw === undefined) return fallback;
  const cleaned = String(raw)
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned || cleaned === '-') return fallback;

  // Handle Brazilian 1.234,56 vs US 1,234.56
  let normalized = cleaned;
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Parse Brazilian date/datetime: "23/12/2026 17:47:55" or "23/12/2026".
 * Returns { date: 'YYYY-MM-DD', dateTime: 'YYYY-MM-DDTHH:mm:ss', sortKey: number } or null.
 */
function parseBrazilianDateTime(raw) {
  const str = cleanString(raw);
  if (!str || str === '-') return null;

  const match = str.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) return null;

  const [, day, month, year, hh = '00', mm = '00', ss = '00'] = match;
  const date = `${year}-${month}-${day}`;
  const time = `${hh}:${mm}:${ss}`;
  const dateTime = `${date}T${time}`;
  const sortKey = Date.parse(`${dateTime}Z`) || 0;
  return { date, time, dateTime, sortKey };
}

function normalizeProfitSide(raw) {
  const s = cleanString(raw).toUpperCase();
  if (s === 'C' || s === 'COMPRA' || s === 'BUY') return 'buy';
  if (s === 'V' || s === 'VENDA' || s === 'SELL') return 'sell';
  return null;
}

function isProfitExecutedStatus(raw) {
  const s = cleanString(raw).toLowerCase();
  return s === 'executada' || s === 'parcialmente executada' || s === 'filled' || s === 'partially filled';
}

function getField(record, ...candidates) {
  if (!record || typeof record !== 'object') return undefined;
  for (const key of candidates) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  const lowerMap = new Map(Object.keys(record).map((k) => [k.trim().toLowerCase(), record[k]]));
  for (const key of candidates) {
    const val = lowerMap.get(key.toLowerCase());
    if (val !== undefined && val !== null) return val;
  }
  return undefined;
}

/**
 * Parse Profit (Neologica) order history CSV exports.
 * Normalizes executed rows into chronological generic fill records and delegates
 * position matching / FIFO pairing to parseGenericTransactions.
 */
async function parseProfitNeologica(records, existingPositions = {}, context = {}) {
  const normalized = [];

  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    const status = getField(row, 'Status');
    if (!isProfitExecutedStatus(status)) {
      continue;
    }

    const symbol = cleanString(getField(row, 'Ativo', 'Symbol')).toUpperCase();
    const side = normalizeProfitSide(getField(row, 'Lado', 'Side'));
    const executedQty = parseBrazilianNumber(
      getField(row, 'Qtd Executada', 'Quantidade Executada', 'Quantidade', 'Qty'),
      0
    );
    const price = parseBrazilianNumber(
      getField(row, 'Média', 'Media', 'Preço Médio', 'Preço', 'Preco', 'Price'),
      null
    );
    const parsedDt =
      parseBrazilianDateTime(getField(row, 'Última Atualização', 'Ultima Atualizacao', 'Criação', 'Criacao')) ||
      parseBrazilianDateTime(getField(row, 'Criação', 'Criacao'));

    if (!symbol || !side || !(executedQty > 0) || !(price > 0) || !parsedDt) {
      continue;
    }

    const account = cleanString(getField(row, 'Conta'));
    const brokerName = cleanString(getField(row, 'Corretora'));
    const orderId = cleanString(getField(row, 'ClOrdID', 'TaskID'));
    const rawStrategy = cleanString(getField(row, 'Estratégia', 'Estrategia'));
    const strategy = rawStrategy && rawStrategy !== '-' ? rawStrategy : '';
    const exchange = cleanString(getField(row, 'Exchange'));

    normalized.push({
      _sortKey: parsedDt.sortKey,
      _origIndex: i,
      Symbol: symbol,
      Side: side,
      Quantity: executedQty,
      Price: price,
      Date: parsedDt.date,
      Time: parsedDt.time,
      DateTime: parsedDt.dateTime,
      'Order ID': orderId,
      Account: account || brokerName,
      Strategy: strategy,
      Currency: 'BRL',
      Exchange: exchange
    });
  }

  // Profit exports are typically newest-first; sort oldest-first so FIFO matching
  // pairs entries and exits in true execution order.
  normalized.sort((a, b) => a._sortKey - b._sortKey || b._origIndex - a._origIndex);

  const genericContext = {
    ...context,
    brokerTag: 'profit',
    userTimezone: context.userTimezone || 'America/Sao_Paulo'
  };

  return parseGenericTransactions(normalized, existingPositions, null, genericContext);
}

module.exports = {
  parseProfitNeologica,
  parseBrazilianNumber,
  parseBrazilianDateTime
};
