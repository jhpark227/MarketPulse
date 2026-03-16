interface IndexQuote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
}

interface StockQuote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
}

interface MarketData {
  indices: IndexQuote[];
  notableStocks: StockQuote[];
  fetchedAt: string;
}

const INDICES = [
  { symbol: '^GSPC',  name: 'S&P 500'      },
  { symbol: '^IXIC',  name: 'NASDAQ'        },
  { symbol: '^DJI',   name: 'DOW'           },
  { symbol: '^RUT',   name: 'Russell 2000'  },
  { symbol: '^VIX',   name: 'VIX'           },
];

// Mega-cap stocks ($100B+ market cap) to monitor for notable moves
const WATCHLIST_STOCKS = [
  { symbol: 'AAPL',  name: 'Apple'       },
  { symbol: 'MSFT',  name: 'Microsoft'   },
  { symbol: 'NVDA',  name: 'NVIDIA'      },
  { symbol: 'AMZN',  name: 'Amazon'      },
  { symbol: 'GOOGL', name: 'Alphabet'    },
  { symbol: 'META',  name: 'Meta'        },
  { symbol: 'TSLA',  name: 'Tesla'       },
  { symbol: 'AVGO',  name: 'Broadcom'    },
  { symbol: 'TSM',   name: 'TSMC'        },
  { symbol: 'JPM',   name: 'JPMorgan'    },
  { symbol: 'V',     name: 'Visa'        },
  { symbol: 'WMT',   name: 'Walmart'     },
  { symbol: 'UNH',   name: 'UnitedHealth'},
  { symbol: 'XOM',   name: 'ExxonMobil'  },
  { symbol: 'MA',    name: 'Mastercard'  },
  { symbol: 'ORCL',  name: 'Oracle'      },
  { symbol: 'COST',  name: 'Costco'      },
  { symbol: 'AMD',   name: 'AMD'         },
  { symbol: 'NFLX',  name: 'Netflix'     },
  { symbol: 'GS',    name: 'Goldman Sachs'},
];

// Threshold: include if absolute move >= 3%
const NOTABLE_MOVE_THRESHOLD = 3.0;

async function fetchQuote(symbol: string): Promise<{ price: number; change: number; changePercent: number } | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NewsPulse/1.0)',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;

    const json = await res.json() as any;
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta) return null;

    const price = meta.regularMarketPrice ?? null;
    const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? null;
    if (price == null || prevClose == null) return null;

    const change = price - prevClose;
    const changePercent = (change / prevClose) * 100;
    return { price, change, changePercent };
  } catch {
    return null;
  }
}

export async function fetchMarketData(): Promise<MarketData | null> {
  const [indexResults, stockResults] = await Promise.all([
    Promise.all(
      INDICES.map(async (idx) => {
        const quote = await fetchQuote(idx.symbol);
        if (!quote) return null;
        return { symbol: idx.symbol, name: idx.name, ...quote } as IndexQuote;
      })
    ),
    Promise.all(
      WATCHLIST_STOCKS.map(async (stock) => {
        const quote = await fetchQuote(stock.symbol);
        if (!quote) return null;
        return { symbol: stock.symbol, name: stock.name, ...quote } as StockQuote;
      })
    ),
  ]);

  const indices = indexResults.filter((r): r is IndexQuote => r !== null);
  if (indices.length === 0) return null;

  // Include stocks with notable moves (>= threshold) sorted by absolute % change
  const notableStocks = stockResults
    .filter((r): r is StockQuote => r !== null)
    .filter(s => Math.abs(s.changePercent) >= NOTABLE_MOVE_THRESHOLD)
    .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));

  return { indices, notableStocks, fetchedAt: new Date().toISOString() };
}

export function formatMarketDataForPrompt(data: MarketData): string {
  const indexLines = data.indices.map(idx => {
    const sign = idx.change >= 0 ? '+' : '';
    const isVix = idx.name === 'VIX';
    if (isVix) {
      return `• ${idx.name}: ${idx.price.toFixed(2)} (${sign}${idx.change.toFixed(2)})`;
    }
    return `• ${idx.name}: ${idx.price.toFixed(2)} (${sign}${idx.change.toFixed(2)}, ${sign}${idx.changePercent.toFixed(2)}%)`;
  });

  let result = `[주요 지수 종가]\n${indexLines.join('\n')}`;

  if (data.notableStocks.length > 0) {
    const stockLines = data.notableStocks.map(s => {
      const sign = s.change >= 0 ? '+' : '';
      return `• ${s.name} (${s.symbol}): $${s.price.toFixed(2)} (${sign}${s.change.toFixed(2)}, ${sign}${s.changePercent.toFixed(2)}%)`;
    });
    result += `\n\n[시총 상위 주목 종목 (당일 ±${NOTABLE_MOVE_THRESHOLD}% 이상 변동)]\n${stockLines.join('\n')}`;
  }

  return result;
}
