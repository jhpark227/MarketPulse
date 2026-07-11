import { GoogleGenAI } from '@google/genai';

interface ArticleInput {
  title: string;
  source: string;
}

export interface ArticleEnrichment {
  title: string;
  summary: string;
  investmentPoints: string[];
}

const PRIMARY_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODELS = ['gemini-2.5-flash-lite', 'gemini-2-flash'];

function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY not set');
  return new GoogleGenAI({ apiKey });
}

function isOverloadedError(err: any): boolean {
  return err?.status === 429 || err?.status === 503 || String(err).includes('overloaded');
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: { contents: string; config: object }
): Promise<{ text: string | undefined }> {
  // Try primary model with up to 3 attempts (exponential backoff: 2s, 4s)
  const primaryDelays = [2000, 4000];
  for (let attempt = 0; attempt <= primaryDelays.length; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: PRIMARY_MODEL,
        ...params,
      });
      return { text: response.text };
    } catch (err: any) {
      if (!isOverloadedError(err)) throw err;
      if (attempt < primaryDelays.length) {
        console.warn(`[GeminiServer] ${PRIMARY_MODEL} overloaded (attempt ${attempt + 1}), retrying in ${primaryDelays[attempt] / 1000}s...`);
        await sleep(primaryDelays[attempt]);
      }
    }
  }

  // Try each fallback model once, with a 3s retry on overload
  for (const fallbackModel of FALLBACK_MODELS) {
    console.warn(`[GeminiServer] ${PRIMARY_MODEL} persistently overloaded, falling back to ${fallbackModel}`);
    for (let attempt = 0; attempt <= 1; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: fallbackModel,
          ...params,
        });
        return { text: response.text };
      } catch (err: any) {
        if (!isOverloadedError(err)) throw err;
        if (attempt === 0) {
          console.warn(`[GeminiServer] ${fallbackModel} overloaded, retrying in 3s...`);
          await sleep(3000);
        }
      }
    }
    console.warn(`[GeminiServer] ${fallbackModel} also overloaded, trying next fallback...`);
  }

  throw new Error(`All models overloaded (${[PRIMARY_MODEL, ...FALLBACK_MODELS].join(', ')}). Giving up.`);
}

export async function enrichArticlesServer(
  articles: ArticleInput[]
): Promise<ArticleEnrichment[]> {
  const ai = getAI();

  const articleList = articles
    .map((a, i) => `${i + 1}. "${a.title}" (Source: ${a.source})`)
    .join('\n');

  const prompt = `You are a financial analyst. For each of the following ${articles.length} news articles, provide:
1. A concise summary (3-4 sentences) of the article's key content
2. 2-3 actionable investment points or takeaways

IMPORTANT:
- All summaries and investment points MUST be written in Korean (한국어).
- You MUST return exactly ${articles.length} elements in the array, one per article, in the same order.
- Do NOT skip any article. Every article must have a summary and investmentPoints.

Articles:
${articleList}

Respond ONLY with a valid JSON array. No markdown, no code fences, no explanation — raw JSON only.
The array must have exactly ${articles.length} elements with this structure:
[
  {
    "summary": "한국어 요약 텍스트...",
    "investmentPoints": ["투자포인트 1", "투자포인트 2"]
  }
]`;

  try {
    const response = await generateWithFallback(ai, {
      contents: prompt,
      config: { tools: [{ googleSearch: {} }] },
    });

    const text = response.text || '[]';
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.warn('[GeminiServer] Could not parse enrichment response:', text.slice(0, 200));
      return [];
    }

    const parsed: { summary: string; investmentPoints: string[] }[] = JSON.parse(jsonMatch[0]);
    if (parsed.length !== articles.length) {
      console.warn(`[GeminiServer] Expected ${articles.length} enrichments, got ${parsed.length}`);
    }
    return parsed.map((item, i) => ({
      title: articles[i]?.title || '',
      summary: item.summary,
      investmentPoints: item.investmentPoints,
    }));
  } catch (error) {
    console.error('[GeminiServer] Enrichment error:', error);
    return [];
  }
}

export async function selectTopArticles(
  articles: Array<{ title: string; source: string; score: number }>,
  targetCount: number
): Promise<number[]> {
  const ai = getAI();

  const articleList = articles
    .map((a, i) => `${i}. [score:${a.score}] "${a.title}" (${a.source})`)
    .join('\n');

  const prompt = `You are a financial editor selecting the most market-moving news for today's US stock market briefing.

From the articles below, select exactly ${targetCount} that are most important for investors today.
Prioritize: Fed/monetary policy, major index moves, earnings surprises, macro data, systemic risks.
Deprioritize: minor company news, lifestyle/opinion pieces, duplicate topics (pick the best-sourced one).
The "score" field shows how many queries this article appeared in — higher means more cross-topic relevance.

Articles:
${articleList}

Respond ONLY with a JSON array of the selected indices (0-based), e.g.: [0, 2, 5, 7, 9]
No explanation, no markdown — raw JSON array only.`;

  try {
    const response = await generateWithFallback(ai, {
      contents: prompt,
      config: {},
    });

    const text = response.text || '[]';
    const match = text.match(/\[[\d,\s]+\]/);
    if (!match) {
      console.warn('[GeminiServer] Could not parse article selection, falling back to top N');
      return articles.slice(0, targetCount).map((_, i) => i);
    }

    const indices: number[] = JSON.parse(match[0]);
    const valid = indices.filter(i => i >= 0 && i < articles.length);
    return valid.slice(0, targetCount);
  } catch (error) {
    console.error('[GeminiServer] Article selection error:', error);
    return articles.slice(0, targetCount).map((_, i) => i);
  }
}

export async function generateMarketSummary(
  articles: Array<{ title: string; summary?: string | null }>,
  reportType: 'pre-market' | 'post-market',
  marketDataSection?: string
): Promise<string> {
  const ai = getAI();

  const isPostMarket = reportType === 'post-market';

  const timeContext = isPostMarket
    ? '오늘 미국 주식 시장이 마감된 후'
    : '오늘 미국 주식 시장이 열리기 전';

  const indexSection = (isPostMarket && marketDataSection)
    ? `아래는 오늘의 실제 미국 주요 지수 종가 및 시총 상위 주목 종목 데이터입니다. 이 수치를 그대로 사용하세요 (절대 수정하거나 추측하지 마세요):

${marketDataSection}

`
    : '';

  const indexSectionHeader = (isPostMarket && marketDataSection)
    ? `[주요 지수 종가] 섹션은 위 데이터를 그대로 사용하여 먼저 작성하고, 이후 아래 섹션들을 작성하세요.\n\n`
    : '';

  const prompt = `You are a senior financial analyst writing a daily market briefing in Korean.
${timeContext} 주요 뉴스를 기반으로 전체 시장 요약을 작성하세요.
${indexSection}기사 목록:
${articles.map((a, i) => `${i + 1}. ${a.title}${a.summary ? ' - ' + a.summary : ''}`).join('\n')}

요구사항:
아래 섹션 구조를 정확히 지켜서 작성하세요. 각 섹션 헤더는 대괄호로 감싸고 단독 줄에 위치해야 합니다.
${indexSectionHeader}${isPostMarket && marketDataSection ? `[주요 지수 종가]
(위에서 제공된 실제 데이터를 그대로 작성)

` : ''}[시장 동향]
전체적인 시장 흐름을 3-5문장으로 서술하세요.

[핵심 이슈]
• 핵심 이슈 1
• 핵심 이슈 2
• 핵심 이슈 3

[주목 섹터/종목]
위에서 제공된 [시총 상위 주목 종목] 데이터(당일 ±3% 이상 변동 종목)가 있다면 해당 종목의 등락 원인과 시사점을 포함하여 2-3문장으로 서술하세요. 데이터가 없으면 뉴스 기반으로 주목할 섹터와 종목을 서술하세요.

주의사항:
- 섹션 헤더([주요 지수 종가], [시장 동향], [핵심 이슈], [주목 섹터/종목])는 반드시 위 형식 그대로 사용하세요.
- 마크다운 문법(**, *, #, __ 등)을 절대 사용하지 마세요.
- 순수 텍스트와 • 기호만 사용하세요.
- 모든 내용은 한국어로 작성하세요.
- 응답은 순수 텍스트로만 작성하세요 (JSON 아님).`;

  try {
    const response = await generateWithFallback(ai, {
      contents: prompt,
      config: {},
    });

    return response.text || '시장 요약을 생성할 수 없습니다.';
  } catch (error) {
    console.error('[GeminiServer] Market summary error:', error);
    return '시장 요약을 생성할 수 없습니다.';
  }
}
