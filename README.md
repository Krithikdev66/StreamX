# StreamX – Your Live TV Universe

StreamX is a full-stack, responsive IPTV streaming web application built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **HLS.js**, **IndexedDB**, and an **Express** backend proxy. It enables users to discover live IPTV channels, browse 10 broadcast categories, explore an interactive Countries & Regional Languages directory (with a dedicated 13-language India Television Hub), play live HLS/M3U8 streams with real-time diagnostics, check stream availability on demand, locally edit channel classifications, and manage multiple IPTV playlists.

---

## Key Features

- **Multi-Default IPTV Source System**:
  - **Default 1 (Global Live TV)**: `https://iptv-org.github.io/iptv/index.m3u` (10,800+ channels)
  - **Default 2 (Kids & Disney Channels)**: `https://iptv-org.github.io/iptv/categories/kids.m3u`
  - **Default 3 (Movies & Cinema)**: `https://iptv-org.github.io/iptv/categories/movies.m3u`
- **IPTV Source Management Modal (`IPTV SOURCE`)**:
  - View active source, partially masked playlist URL, connection status, last refreshed timestamp, and channel counts.
  - Switch between default links, change active IPTV link, add 1 or multiple remote M3U/M3U8 URLs at once, upload local `.m3u`/`.m3u8` files, or remove custom playlists.
- **Intelligent IndexedDB Playlist Caching & Synchronization**:
  - Stores large playlists (10,000+ channels) in IndexedDB while keeping `localStorage` lean for settings, favorites, watch history, and manual metadata corrections.
  - Detects cache expiration, performs incremental channel updates without replacing unchanged records, prevents duplicate playlist imports, and preserves working cached data if a network refresh fails.
- **Countries & Regional Languages Directory (`/countries`)**:
  - Dedicated **India Regional Television Directory** with all 13 Indian languages (`Hindi`, `Tamil`, `Telugu`, `Malayalam`, `Kannada`, `Bengali`, `Marathi`, `Gujarati`, `Punjabi`, `Bhojpuri`, `Odia`, `Assamese`, `English`) and major broadcaster filters (`Sony`, `Zee`, `Star / Asianet`, `Sun Network`, `Colors`, `Doordarshan`, `Aaj Tak / India Today`, `NDTV`, `ABP`, `TV9`, `B4U / Shemaroo`, `ETV`, `PTC`).
  - Smart country & language classification that maps Indian FAST/diaspora channels (like `Sony KAL Hindi`) to India without misclassifying international channels (like `Sony Channel Brazil`).
  - Manual channel classification editor allowing users to locally override any channel's Country, Language, or Category.
- **On-Demand Channel Availability Checker**:
  - Check stream reachability (`Available`, `Unavailable`, `Unknown`) with limited concurrency (max 3 simultaneous requests), 7-second timeouts, 10-minute result caching, and 1-click retry.
- **Advanced HLS.js Video Player**:
  - Adaptive bitrate quality selector (`Auto`, `1080p`, `720p`, `480p`, `360p`), Picture-in-Picture (PiP), Fullscreen, persistent volume/mute state, keyboard shortcuts (`Space`/`K`, `M`, `F`, `R`, `D`, `ArrowUp/Down`, `ArrowLeft/Right` channel zapping), automatic HLS error recovery, and a live Stream Diagnostics overlay (`[D]`) showing detected resolution, connect latency, and buffer health.
- **Data Management & Security**:
  - Export/Import settings and manual channel corrections as JSON (automatically redacting private tokens/credentials).
  - SSRF-protected backend endpoints (`/api/proxy-playlist` and `/api/check-stream`) blocking private, loopback, link-local, and cloud metadata IPs.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, React Router v7, Lucide React
- **Streaming Engine**: HLS.js + HTML5 Video API
- **Storage**: IndexedDB (large playlist channel storage) + LocalStorage (preferences, favorites, history, overrides)
- **Backend**: Node.js, Express (`server.ts`), DNS/IP validation

---

## Installation & Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (optional — sensible defaults are built in):
```env
VITE_DEFAULT_IPTV_URL="https://iptv-org.github.io/iptv/index.m3u"
VITE_DEFAULT_IPTV_URL_2="https://iptv-org.github.io/iptv/categories/kids.m3u"
VITE_DEFAULT_IPTV_URL_3="https://iptv-org.github.io/iptv/categories/movies.m3u"
VITE_DEFAULT_EPG_URL=""
VITE_PUBLIC_DIRECTORY_URL=""
```

### 3. Run Development Server
```bash
npm run dev
```
The application runs on `http://localhost:3000`.

### 4. Run Automated Tests
```bash
npx tsx src/tests/streamx.test.ts
```

### 5. Build for Production
```bash
npm run build
npm start
```

---

## Render Deployment Instructions

1. Push the repository to GitHub/GitLab.
2. In **Render**, create a new **Web Service** connected to your repository.
3. Configure the service settings:
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npx tsx server.ts` (or `npm start`)
4. Add environment variables in Render Dashboard (`NODE_ENV=production`, plus any custom `VITE_DEFAULT_IPTV_URL` values).
5. Deploy — Render will build the Vite frontend into `dist/` and serve both the SPA and `/api/*` routes from `server.ts`.

---

## Troubleshooting

- **Playlist Blocked by CORS**: Keep **Server Proxy Fallback for Remote Playlists** enabled in **Settings**. StreamX will automatically fetch the playlist through `/api/proxy-playlist`.
- **Stream Shows "Stream Unavailable"**: Some third-party IPTV broadcasters geo-restrict streams or use non-browser protocols (`rtmp://`, `udp://`). Click **Check** on the channel card or press **R** in the player to retry playback.
- **Missing or Misclassified Channel Country/Language**: Click the **Edit (Pencil)** button on any channel card to override its Country, Language, or Category locally.
