<div align="center">

# 📈 MarketPulse

**AI-powered U.S. market dashboard for pre/post-market briefings and on-demand news analysis.**

**미국 시장 개장 전후 자동 시황 요약과 AI 기반 뉴스 분석을 제공하는 금융 인텔리전스 대시보드.**

[![React](https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Gemini](https://img.shields.io/badge/Gemini_API-8E75B2?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

</div>

---

## Screenshots

<!-- Add your screenshots here -->
> _Screenshots coming soon._

---

## Key Features

- **자동 시황 리포트** — 미국 증시 개장 5분 전(오전 9:25 ET)과 마감 5분 후(오후 4:05 ET)에 AI가 자동으로 시황 요약 리포트를 생성합니다. 주말 및 미국 시장 공휴일은 자동으로 스킵됩니다.
- **AI 뉴스 요약 (한국어)** — Google News RSS에서 수집한 최신 금융 뉴스를 Gemini API가 한국어로 요약하고, 핵심 투자 포인트와 출처 링크를 함께 제공합니다.
- **사용자 정의 뉴스 검색** — 종목, 섹터, 또는 특정 테마를 검색하면 관련 뉴스를 AI가 즉시 분석해 인사이트를 제공합니다.
- **리포트 타임라인** — 과거 시황 리포트를 날짜별로 열람하고 중요한 시장 흐름을 복기할 수 있습니다.
- **북마크** — 중요한 뉴스와 인사이트를 저장해두고 언제든지 다시 확인할 수 있습니다.

---

## Tech Stack

| Category | Technology |
|---|---|
| Frontend | React 19, TypeScript, Tailwind CSS |
| Build Tool | Vite 6 |
| Backend | Express 5, Node.js |
| Database | SQLite (`better-sqlite3`) |
| AI / LLM | Google Gemini API (with Google Search grounding) |
| News Source | Google News RSS (`fast-xml-parser`) |
| Scheduler | `node-cron` (America/New_York timezone, DST-aware) |

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/your-username/marketpulse.git
cd marketpulse
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

프로젝트 루트에 `.env.local` 파일을 생성하고 Gemini API 키를 입력합니다:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

> Gemini API 키는 [Google AI Studio](https://aistudio.google.com/app/apikey)에서 발급받을 수 있습니다.

### 4. Run the app

```bash
npm run dev
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:3001`

---

## Project Structure

```
marketpulse/
├── App.tsx                          # 메인 컴포넌트 (탭 네비게이션)
├── index.tsx                        # 앱 진입점
├── types.ts                         # TypeScript 인터페이스
├── components/
│   ├── DailyReportView.tsx          # 자동 시황 리포트 뷰
│   ├── ReportTimeline.tsx           # 과거 리포트 타임라인
│   └── NewsCard.tsx                 # AI 인사이트 카드
├── services/
│   ├── geminiService.ts             # 클라이언트: /api/enrich 호출
│   └── rssService.ts                # 클라이언트: /api/news/search 호출
└── server/
    ├── index.ts                     # Express 서버 진입점
    ├── db.ts                        # SQLite 설정 및 헬퍼
    ├── scheduler.ts                 # 자동 리포트 스케줄러 (node-cron)
    ├── routes/                      # API 라우트
    └── services/
        ├── geminiService.server.ts  # Gemini API 연동 (서버 전용)
        └── rssService.server.ts    # Google News RSS 파싱
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/news/search?q=...` | Google News RSS 프록시 |
| `POST` | `/api/enrich` | Gemini 기사 요약 및 인사이트 생성 |
| `GET` | `/api/reports` | 최근 리포트 목록 (페이지네이션) |
| `GET` | `/api/reports/latest` | 최신 리포트 + 기사 목록 |
| `GET` | `/api/reports/:id` | 특정 리포트 조회 |
| `POST` | `/api/reports/generate` | 수동 리포트 생성 트리거 |

---

## Automated Schedule

자동 리포트는 `America/New_York` 타임존 기준으로 실행되며, DST(서머타임)를 자동으로 반영합니다.

| Type | ET (New York) | KST (서울) DST | KST (서울) 비DST |
|---|---|---|---|
| Pre-market | 09:25 AM Mon–Fri | 22:25 | 23:25 |
| Post-market | 04:05 PM Mon–Fri | 05:05 (+1) | 06:05 (+1) |

---

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.

---

<div align="center">
  <sub>For informational purposes only. Not financial advice.</sub>
</div>
