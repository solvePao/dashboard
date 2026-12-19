# Mobile Dashboard Architecture

## 1. Overview

The mobile dashboard is a dedicated, landscape-oriented Single-Page Application (SPA) built with **Vue 3** (Composition API, `<script setup>`), **TypeScript** (strict mode), **Tailwind CSS v4**, **Lucide Icons**, **Reka UI**, and **Vite**.

Designed to run on mobile devices or dedicated companion displays, the application pairs with the web dashboard via 32-character hexadecimal cryptographic session tokens, backend-rendered SVG QR codes, and 6-character short pairing codes. Once authorized, it acquires a persistent 6-month access token for continuous API communication.

The codebase enforces strict separation of concerns:
- **Domain Types (`src/types/`)**: Contract definitions for device auth, session status, and layout.
- **API Network Layer (`src/api/`)**: Centralized HTTP client and typed pairing endpoints.
- **Services Layer (`src/services/`)**: Cryptographic session generator and `localStorage` token storage driver.
- **Composables Layer (`src/composables/`)**: Reactive state controllers managing pairing state, orientation lock, and theme.
- **UI Components Layer (`src/components/`)**: Modular presentation components structured around a horizontal split layout.
- **Styles Layer (`src/styles/`)**: Decoupled stylesheets for theme variables and landscape orientation locking rules.

---

## 2. Directory Structure

```
mobile/
├── index.html
├── package.json
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── architecture.md
└── src/
    ├── main.ts                    # Application bootstrapper & theme initialization
    ├── App.vue                    # Root shell mounting the horizontal split layout
    │
    ├── types/                     # Strongly typed domain models & API contracts
    │   ├── auth.ts                # UserProfile, AuthState, SessionResponse, CheckAuthResponse, MeResponse
    │   └── layout.ts              # SplitRatio, WidgetSide, WidgetKey, WidgetLayout, WIDGET_SIDES
    │
    ├── api/                       # Centralized REST network layer
    │   ├── client.ts              # Typed fetch client with ApiError and JSON handling
    │   └── deviceAuthApi.ts       # Session creation, auth checking, and /api/auth/me verification
    │
    ├── services/                  # Non-reactive business logic & utilities
    │   ├── crypto.ts              # 32-hex secure random session ID generator (crypto.getRandomValues)
    │   ├── deviceStorage.ts       # LocalStorage driver for mobile device token persistence
    │   ├── weatherApi.ts          # Open-Meteo forecast & air quality client
    │   └── stockApi.ts            # TradingView scanner client with 5m cache & backoff
    │
    ├── widgets/                   # Mobile dashboard widget registry & strategies
    │   └── registry.ts            # MOBILE_WIDGET_REGISTRY & resolveDashboardWidgets mapper
    │
    ├── composables/               # Reactive state controllers
    │   ├── useDeviceAuth.ts       # Pairing lifecycle, token restore, and reactive status
    │   ├── useOrientationLock.ts  # Screen orientation lock and fullscreen management
    │   ├── useWidgetLayout.ts     # Bidirectional panel placement, reordering & persistence
    │   ├── useWidgets.ts          # Reactive store for device widgets synced via socket
    │   └── useTheme.ts            # Light/Dark/System theme switcher with storage sync
    │
    ├── components/                # Modular UI presentation components
    │   ├── HorizontalSplitLayout.vue # Dual-panel responsive container with configurable split ratio
    │   ├── DashboardWidgetPanel.vue  # Dynamic host panel mounting active widget in VerticalSlidePager
    │   ├── WidgetLayoutSettings.vue  # Reorder & cross-panel destination selector with reset layout
    │   ├── VerticalSlidePager.vue # Smooth vertical slide pager with touch, wheel & morphing dots
    │   ├── DeviceLeftPanel.vue    # Left panel pairing guide & unlinked status indicators
    │   ├── DevicePairingSteps.vue # 3-step actionable pairing guide with real-time auto-pairing notice
    │   ├── DeviceLinkedSummary.vue# Active connection summary and 6-month validity badge
    │   ├── DeviceSettingsModal.vue# Full-width tabbed Settings page (Layout, Display, Account)
    │   ├── DevicePairingView.vue  # SVG QR code display, 6-char code badge, and refresh button
    │   ├── DeviceAuthorizedMinimalView.vue # Multi-mode Clock & synchronization view (Digital, Analog, Calendar)
    │   ├── clock/
    │   │   ├── DigitalClockView.vue  # 12h/24h digital clock with animated colons and date badges
    │   │   ├── AnalogClockView.vue   # SVG analog dial with smooth 60fps sweep / mechanical tick and date window
    │   │   └── MonthCalendarView.vue # Interactive monthly calendar grid with month/year navigation and Today reset
    │   ├── widgets/
    │   │   ├── WeatherWidget.vue  # Full weather display with multi-city horizontal swipe animation
    │   │   ├── WeatherEffects.vue # GPU-accelerated atmospheric visual shaders
    │   │   ├── StockWidget.vue    # Full stock display with live quotes & detail inspection mode
    │   │   ├── WalkieTalkieWidget.vue # Compact Caller / Walkie-talkie live calling interface
    │   │   ├── CallerWaitingModal.vue # Scoped dialog anchored to the panel hosting the Caller widget
    │   │   └── SettingsWidget.vue     # Single-button widget that opens the full-width Settings page
    │
    ├── styles/                    # Decoupled stylesheets
    │   ├── theme.css              # @theme inline tokens, :root and .dark CSS variables
    │   └── orientation.css        # .orientation-locked-container & portrait 90deg transform
    │
    ├── style.css                  # Main stylesheet entry importing theme and orientation rules
    └── lib/
        ├── logger.ts              # Scoped console logger with dev-mode guards
        └── utils.ts               # CSS class merger utility (clsx + tailwind-merge)
```

---

## 3. Architecture Layers & Data Flow

```mermaid
flowchart TD
    subgraph UIComponents["UI Components Layer (src/components/ & App.vue)"]
        App["App.vue"]
        SplitLayout["HorizontalSplitLayout.vue"]
        LeftPairing["DeviceLeftPanel.vue (unauthed)"]
        RightPairing["DevicePairingView.vue (unauthed)"]
        WidgetPanelLeft["DashboardWidgetPanel.vue (left)"]
        WidgetPanelRight["DashboardWidgetPanel.vue (right)"]
        SettingsModal["DeviceSettingsModal.vue"]
        LayoutSettings["WidgetLayoutSettings.vue"]
        Pager["VerticalSlidePager.vue"]
        WaitModal["CallerWaitingModal.vue"]
    end

    App --> SplitLayout
    SplitLayout -->|unauthed left| LeftPairing
    SplitLayout -->|unauthed right| RightPairing
    SplitLayout -->|authed left| WidgetPanelLeft
    SplitLayout -->|authed right| WidgetPanelRight
    WidgetPanelLeft --> Pager
    WidgetPanelRight --> Pager
    App --> SettingsModal
    SettingsModal --> LayoutSettings
    App --> WaitModal

    subgraph ComposablesLayer["Composables Layer (src/composables/)"]
        useDeviceAuth["useDeviceAuth()"]
        useOrientationLock["useOrientationLock()"]
        useWidgetLayout["useWidgetLayout()"]
        useWidgets["useWidgets()"]
        useWalkieTalkie["useWalkieTalkie()"]
    end

    App --> useDeviceAuth
    App --> useOrientationLock
    App --> useWidgetLayout
    App --> useWidgets
    App --> useWalkieTalkie
    LayoutSettings --> useWidgetLayout

    subgraph ServicesLayer["Services Layer (src/services/)"]
        CryptoService["crypto.ts\n(generateSessionIdHex)"]
        DeviceStorage["deviceStorage.ts\n(getStoredDeviceToken, setStoredDeviceToken, removeStoredDeviceToken)"]
    end

    subgraph APILayer["REST API Layer (src/api/)"]
        DeviceAuthAPI["deviceAuthApi.ts\n(createDeviceSessionApi, checkDeviceAuthApi, fetchMeApi)"]
        Client["client.ts\n(apiClient, ApiError)"]
    end

    useDeviceAuth --> CryptoService
    useDeviceAuth --> DeviceStorage
    useDeviceAuth --> DeviceAuthAPI

    DeviceAuthAPI --> Client

    subgraph Backend["Backend Worker (Cloudflare D1)"]
        Worker["/api/auth/device/session\n/api/auth/device/check\n/api/auth/me"]
    end

    Client --> Worker
```

### Layer Details

1. **`src/types/` (Domain Types)**
   - **`auth.ts`**:
     - `UserProfile`: `id`, `email`, `name`, `picture_url`.
     - `AuthState`: `"idle" | "loading" | "pending" | "checking" | "authorized" | "expired" | "error"`.
     - `SessionResponse`: `session_id`, `short_code`, `qr_svg`, `expires_at`.
     - `CheckAuthResponse`: `status`, `token`, `user`.
     - `MeResponse`: `user`.
   - **`layout.ts`**:
     - `SplitRatio`: `"50-50" | "30-70" | "70-30"`.
     - `WidgetSide`: `"left" | "right"`.
     - `WidgetKey`: `"weather" | "clock" | "walkie_talkie" | "stock" | "settings"`.
     - `WidgetLayout`: `Record<WidgetSide, WidgetKey[]>`.
     - `WIDGET_SIDES`: `["left", "right"]`.

2. **`src/api/` (Network Layer)**
   - **`client.ts`**: Centralized HTTP fetch client reading `VITE_API_URL`, applying JSON content type headers, verifying response status, and normalizing errors.
   - **`deviceAuthApi.ts`**:
     - `createDeviceSessionApi(sessionId)`: Calls `POST /api/auth/device/session`.
     - `checkDeviceAuthApi(sessionId)`: Calls `POST /api/auth/device/check`.
     - `fetchMeApi(token)`: Calls `GET /api/auth/me` with `Authorization: Bearer <token>`.

3. **`src/services/` (Business Logic & Driver Layer)**
   - **`crypto.ts`**: Uses `crypto.getRandomValues(new Uint8Array(16))` to generate a 32-hex random string matching backend cryptographic requirements.
   - **`deviceStorage.ts`**: Reads, writes, and removes `dashboard.mobile.device_token` in `localStorage` with fail-safe error handling.

4. **`src/composables/` (Reactive Controllers)**
   - **`useDeviceAuth.ts`**: Manages the full pairing lifecycle. Displays the backend's canonical `short_code` (with a local `deriveShortCode` fallback), tracks `authState`, restores saved tokens via `restoreExistingToken` (clears storage only on 401/403; keeps the token and offers retry on network errors), initializes sessions via `createSession`, re-verifies saved tokens first inside `checkAuth`, and cleans up tokens via `disconnect`.
   - **`useWidgetLayout.ts`**: Controls bidirectional widget placement across left and right panels with localStorage persistence per authenticated user, handles empty panels gracefully, and provides reordering and default layout restoration.
   - **`useOrientationLock.ts`**: Monitors screen orientation and document fullscreen state. Requests `screen.orientation.lock("landscape")` when supported and provides `toggleFullscreen`.
   - **`useTheme.ts`**: Weather-driven adaptive theme controller (`syncWeatherTheme`). Automatically sets Light mode during daytime weather and Dark mode during nighttime or dark severe storms (thunderstorms, duststorms), with a local solar time fallback (6 AM - 6 PM) and zero manual UI toggles.

5. **`src/components/` (UI Presentation Layer)**
   - **`HorizontalSplitLayout.vue`**: Configurable dual-pane layout maintaining responsive width ratios and safe-area padding.
   - **`DashboardWidgetPanel.vue`**: Dynamic host panel mounting active widgets into `VerticalSlidePager` with dot variant indicators and stock view mode guards.
   - **`WidgetLayoutSettings.vue`**: UI inside `DeviceSettingsModal` to move widgets between left and right panels or reorder within a panel, with instant layout reset to default.
   - **`DeviceLeftPanel.vue`**: Unauthenticated left pane presenting the 3-step actionable pairing guide (`DevicePairingSteps`) with live status pill, fullscreen toggle, and real-time auto-pairing indicators.
   - **`DevicePairingView.vue`**: Unauthenticated right pane displaying the backend-generated QR code SVG, short pairing code, and session expiry countdown.
   - **`CallerWaitingModal.vue`**: Call waiting dialog scoped and teleported to whichever panel hosts the Caller widget (`.mo-split-${callerSide}`).

6. **`src/styles/` (Modular Styling)**
   - **`theme.css`**: Tailwind CSS v4 color tokens and dark mode overrides.
   - **`orientation.css`**: Defines `.orientation-locked-container` with `container: mo-app / size`, applies a 90-degree CSS rotation in portrait mode, and exposes visually remapped `--mo-safe-top/right/bottom/left` CSS custom properties so safe-area insets match the rotated axes. All active components scale via CSS container queries (`@container mo-app`, `mo-panel`, `pairing`, `pairing-left`, `clock-panel`, `weather`, `stock`, `caller`) instead of viewport-relative `vw`/`vh` units or `sm:`/`md:` breakpoints.

---

## 4. Key Workflows

### 1. App Startup & Token Restoration
```mermaid
sequenceDiagram
    participant App as App.vue
    participant Auth as useDeviceAuth
    participant Storage as deviceStorage
    participant API as deviceAuthApi
    participant Backend as Backend (/api/auth/me)

    App->>Auth: init()
    Auth->>Storage: getStoredDeviceToken()
    alt Token Found
        Auth->>API: fetchMeApi(token)
        API->>Backend: GET /api/auth/me (Bearer token)
        alt Valid Token (200 OK)
            Backend-->>API: { user: {...} }
            API-->>Auth: user data
            Auth->>Auth: authState = "authorized"
        else Token Rejected (401/403)
            Backend-->>API: 401/403
            Auth->>Storage: removeStoredDeviceToken()
            Auth->>Auth: createSession()
        else Backend Unreachable (network/5xx)
            Auth->>Auth: keep token, authState = "error"
            Auth->>Auth: createSession() for pairing display, retry via Check for Auth
        end
    else No Token Found
        Auth->>Auth: createSession()
    end
```

### 2. Session Creation & Pairing Check
1. `useDeviceAuth.createSession` generates a 32-hex session ID using `crypto.generateSessionIdHex()`.
2. Calls `deviceAuthApi.createDeviceSessionApi(sessionId)`.
3. Backend returns the SVG QR code, 6-character short code, and 2-minute (120s) expiration timestamp (`SESSION_TTL_SECS`).
4. `DevicePairingView` renders the SVG QR code and displays the 6-character short code with a live countdown.
5. **Auto-regeneration on expiry**: When a pairing session expires — via WebSocket `expired` event, `checkAuth` returning `expired`, or the local countdown reaching `0:00` — `useDeviceAuth` automatically regenerates a fresh session immediately while the tab is visible (pausing when hidden and refreshing on `visibilitychange`). Automatic failure retries are capped at 3 attempts with exponential backoff (`2s → 4s → 8s`), after which the UI stops in `"error"` state for manual Retry. Manual Refresh/Retry resets the retry counter.
6. User pairs the device from their web dashboard.
7. Mobile user clicks **Check Status** (or real-time WebSocket push completes authorization automatically).
8. `deviceAuthApi.checkDeviceAuthApi(sessionId)` returns status `"authorized"` with a 6-month token and user details.
9. Token is persisted in `localStorage` via `deviceStorage.setStoredDeviceToken`.
10. View automatically transitions to the widget split layout.
11. `useDeviceAuth` establishes a live WebSocket connection via `liveDeviceUrl(token)` to `/api/devices/ws/:token`.

### 3. Self-Disconnect (backend-confirmed)
1. Tapping **Disconnect Device** (in the left box) opens a two-step confirmation in the left box; no request runs yet.
2. On confirm, `useDeviceAuth.disconnect()` calls `disconnectDeviceApi` — `DELETE /api/devices/:token` with the device token as bearer — and waits.
3. Only after the backend confirms (already-gone 401/403/404 counts as confirmed) does it close the socket, wipe `dashboard.mobile.device_token`, and start a fresh pairing session. On network/5xx failure it stays authorized, keeps the token, and shows a retry error in the left box confirmation panel.
4. The backend deletes the D1 row first, then pokes the device object and the user's live hub, so an open web dashboard removes the row immediately.

### 4. Real-Time Revocation Handling
1. When the user revokes the device on the web dashboard, the backend triggers `DeviceObject`'s `/revoke` endpoint.
2. `DeviceObject` pushes `{"status": "revoked", "message": "Device access was revoked from the web dashboard."}` over the active WebSocket and closes the socket.
3. Mobile's `deviceSocket.onmessage` receives the revocation payload.
4. Mobile clears `dashboard.mobile.device_token` from `localStorage`, sets `user` to `null`, and resets `authState` to `"idle"`.
5. Mobile automatically calls `createSession()` to initiate a fresh pairing handshake (rendering a new QR code and shortcode).
6. The UI displays the notification banner: `"Device access was revoked from the web dashboard. Scan QR code to reconnect."`

### 5. Widget Layout & Streamlining Refinements
- **Minimal Clock Header**: Minimal mode header shows only a subtle pulsating green status dot (`h-2 w-2 rounded-full bg-emerald-500 animate-pulse`), omitting verbose "Connected / Welcome" text which is moved to the Settings dialog.
- **Clock Widget Footer**: The bottom synchronized / mode label bar is removed to allocate full vertical space to clock dials and calendars.
- **Clock Sizing & Centering**: Analog Clock, Digital Clock (using fluid `clamp()` typography), and Month Calendar are centered vertically and horizontally, avoiding overflow on small viewports.
- **Weather Widget Hero**: High, Low, and Feels Like are stacked right-aligned with enlarged font and pill badges for clear readability.
- **Stock Widget Terminal Cleanup**: Removed legacy `BBG` / `MATRIX` tags and bottom command bars; simplified interval dropdown labels to concise forms (`1D`, `5D`, `1M`, etc.); replaced live text near the status indicator with a clean pulsing green dot.
- **Caller Widget Fluid Scaling**: Replaced fixed Tailwind sizes and the single `340px` breakpoint across `WalkieTalkieWidget`, `CallerFeaturedInvitation`, `CallerInvitations`, and `WalkieAvatarCluster` with `clamp(..., min(cqw, cqh), ...)` container-query scaling inside the `caller` container (keeping `overflow-y-auto` strictly as a fallback for unusually long lists/alerts). Side-docks call actions vertically on wide-short panels (`min-width: 340px` & `max-height: 380px`, or `min-width: 290px` & `max-height: 280px`) and hides the non-essential footnote when space is tight (`max-height: 360px` or `max-width: 320px`).

---

## 5. Build and Verification Commands

```bash
# Type check and build production bundle
npm run build

# Type check only (no emit)
npm run typecheck

# Start local development server (port 5174)
npm run dev

# Preview production build locally
npm run preview
```

