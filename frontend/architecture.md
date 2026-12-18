# Frontend Architecture

## 1. Overview

The web dashboard frontend is a high-performance, responsive Single-Page Application (SPA) built with **Vue 3** (Composition API, `<script setup>`), **TypeScript** (strict mode), **Tailwind CSS v4**, **Lucide Icons**, **Reka UI**, and **Vite**.

The codebase enforces a strict separation of concerns following modern frontend engineering principles:
- **Domain Types (`src/types/`)**: Contract definitions for auth and device pairing.
- **API Network Layer (`src/api/`)**: Centralized HTTP client with typed responses and error normalization.
- **Services / Business Logic (`src/services/`)**: Non-reactive business logic, storage drivers, and third-party SDK lifecycles (Google Identity Services, `html5-qrcode`).
- **Composables Layer (`src/composables/`)**: Reactive state controllers that coordinate network and storage operations.
- **UI Components Layer (`src/components/`)**: Single-responsibility presentation components.
- **Styles Layer (`src/styles/`)**: Decoupled stylesheets for theme design tokens and component utility classes.

---

## 2. Directory Structure

```
frontend/
├── index.html
├── package.json
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── architecture.md
└── src/
    ├── main.ts                    # Application bootstrapper & theme initialization
    ├── App.vue                    # Root shell layout
    │
    ├── types/                     # Strongly typed domain models & API contracts
    │   ├── auth.ts                # SessionUser, StoredSession, AuthExchangeResponse
    │   ├── device.ts              # DeviceItem, AuthorizeDeviceResult, DevicesResponse
    │   └── gsi.d.ts               # Google Identity Services (GIS) type declarations
    │
    ├── api/                       # Centralized REST network layer
    │   ├── client.ts              # Typed fetch client with ApiError and JSON handling
    │   ├── authApi.ts             # Google credential exchange (/api/auth/google)
    │   └── deviceApi.ts           # Devices query, authorization, and revocation endpoints
    │
    ├── services/                  # Non-reactive business logic & third-party SDK drivers
    │   ├── sessionStorage.ts      # Auth localStorage driver & JWT expiry parsing
    │   ├── googleIdentity.ts      # GIS script loader & Google button renderer
    │   ├── qrScanner.ts           # html5-qrcode camera manager & QR payload extractor
    │   ├── geocodingApi.ts        # Open-Meteo city search client
    │   └── stockApi.ts            # TradingView scanner client for stock search & verification
    │
    ├── composables/               # Reactive state controllers
    │   ├── useAuth.ts             # User session, login, and sign-out reactive state
    │   ├── useDevices.ts          # Connected mobile devices reactive state & actions
    │   ├── useDeviceWidgets.ts    # Per-device widget configuration controller (Weather, Stocks)
    │   └── useTheme.ts            # Light/Dark/System theme switcher with storage sync
    │
    ├── components/                # Modular UI presentation components
    │   ├── TopNavbar.vue          # Header with logo, navigation links, theme toggle, profile dropdown
    │   ├── AppFooter.vue          # Subtle static footer displaying build git commit version
    │   ├── UserProfileCard.vue    # Welcome card with user photo/initial and email
    │   ├── SignInPrompt.vue       # Unauthenticated callout banner
    │   ├── ConnectedDevicesList.vue# Container for paired mobile devices list
    │   ├── DeviceItemRow.vue      # Individual paired device row with manage and re-pair actions
    │   ├── DeviceManageView.vue   # Mobile phone configuration view with unified Device Widgets (Weather cities, Stock watchlist & performance period, and Caller groups)
    │   ├── WalkieTalkieSettings.vue# Caller groups panel rendered inside the Device Widgets Caller row, using AppDialog variant="drawer" for group/device panels
    │   ├── CityPickerModal.vue    # Search and select city modal for Weather widget
    │   ├── StockPickerModal.vue   # All-markets stock/index/crypto search & currency pair picker modal for Stock widget
    │   ├── AddDeviceModal.vue     # Dialog for pairing new mobile devices
    │   ├── RepairDeviceModal.vue  # Dialog for re-pairing and restoring existing mobile devices
    │   ├── DeviceCodeForm.vue     # 6-character pairing code input form
    │   ├── DeviceCameraScanner.vue# Webcam QR scanner frame with status feedback
    │   ├── GoogleSignInButton.vue # Wrapper rendering Google Identity Services button
    │   └── ThemeToggle.vue        # Dropdown / button toggling light, dark, or system mode
    │
    ├── styles/                    # Decoupled stylesheets
    │   ├── theme.css              # @theme inline tokens, :root and .dark CSS variables
    │   └── components.css         # Navigation link utilities (.nav-link)
    │
    ├── style.css                  # Main stylesheet entry importing theme and components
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
        TopNav["TopNavbar.vue"]
        AppFoot["AppFooter.vue"]
        UserCard["UserProfileCard.vue"]
        SignInBox["SignInPrompt.vue"]
        DevList["ConnectedDevicesList.vue"]
        DevRow["DeviceItemRow.vue"]
        DevModal["AddDeviceModal.vue"]
        CodeForm["DeviceCodeForm.vue"]
        CamScan["DeviceCameraScanner.vue"]
        GButton["GoogleSignInButton.vue"]
        TToggle["ThemeToggle.vue"]
    end

    App --> TopNav
    App --> UserCard
    App --> SignInBox
    App --> DevList
    App --> AppFoot
    App --> DevModal

    DevList --> DevRow
    DevModal --> CodeForm
    DevModal --> CamScan
    TopNav --> GButton
    TopNav --> TToggle

    subgraph ComposablesLayer["Composables Layer (src/composables/)"]
        useAuth["useAuth()"]
        useDevices["useDevices()"]
        useTheme["useTheme()"]
    end

    App --> useAuth
    TopNav --> useAuth
    DevList --> useDevices
    DevModal --> useAuth
    GButton --> useAuth
    GButton --> useTheme
    TToggle --> useTheme

    useAuth --> useDevices

    subgraph ServicesLayer["Services Layer (src/services/)"]
        SessionStorage["sessionStorage.ts\n(persistSession, restoreSession, decodeExpiry)"]
        GoogleIdentity["googleIdentity.ts\n(loadGisScript, renderGoogleButton)"]
        QRScanner["qrScanner.ts\n(QrScannerManager, extractSessionOrCode)"]
    end

    subgraph APILayer["REST API Layer (src/api/)"]
        AuthAPI["authApi.ts\n(exchangeGoogleCredential)"]
        DeviceAPI["deviceApi.ts\n(fetchDevicesApi, authorizeDeviceApi, revokeDeviceApi)"]
        Client["client.ts\n(apiClient, ApiError)"]
    end

    useAuth --> SessionStorage
    useAuth --> GoogleIdentity
    useAuth --> AuthAPI
    useDevices --> DeviceAPI
    CamScan --> QRScanner

    AuthAPI --> Client
    DeviceAPI --> Client

    subgraph Backend["Backend Worker (Cloudflare D1)"]
        Worker["/api/auth/google\n/api/devices\n/api/auth/device/authorize"]
    end

    Client --> Worker
```

### Layer Details

1. **`src/types/` (Domain Types)**
   - **`auth.ts`**: `SessionUser` (user attributes from backend), `StoredSession` (localStorage payload with expiry), `AuthExchangeResponse`.
   - **`device.ts`**: `DeviceItem` (token, paired timestamp, expiry), `AuthorizeDeviceResponse`, `AuthorizeDeviceResult`.

2. **`src/api/` (Network Layer)**
   - **`client.ts`**: Generic `apiClient<T>(path, options)` configuring base URL (`VITE_API_URL` or fallback), setting JSON headers, validating `res.ok`, and mapping errors to `ApiError`.
   - **`authApi.ts`**: `exchangeGoogleCredential(credential)` calling `POST /api/auth/google`.
   - **`deviceApi.ts`**:
     - `fetchDevicesApi(credential)` calling `GET /api/devices`.
     - `authorizeDeviceApi(credential, code, deviceName)` calling `POST /api/auth/device/authorize`.
     - `revokeDeviceApi(credential, token)` calling `DELETE /api/devices/:token`.

3. **`src/services/` (Business Logic & Driver Layer)**
   - **`sessionStorage.ts`**: Safely manages `localStorage` operations for `dashboard.auth.session`. Decodes JWT base64 payloads to determine precise session expiration.
   - **`googleIdentity.ts`**: Dynamically injects Google Identity Services (`gsi/client`), prevents duplicate script tags via a shared promise, and renders the official Google sign-in button.
   - **`qrScanner.ts`**: Wraps `html5-qrcode` in an object-oriented manager (`QrScannerManager`) managing webcam permissions, frames, and URL search parameter extraction.

4. **`src/composables/` (Reactive Controllers)**
   - **`useAuth.ts`**: Reactive singleton holding `user`, `currentCredential`, `isLoggedIn`, `authLoading`, and `authError`. Provides `signIn` and `signOut`.
   - **`useDevices.ts`**: Reactive singleton holding `devices` and `devicesLoading`. Provides `fetchDevices`, `authorizeDevice`, and `revokeDevice`.
   - **`useTheme.ts`**: Manages light, dark, and system theme preferences, synchronizing changes across tabs via the `storage` event and toggling the `dark` class on `document.documentElement`.

5. **`src/components/` (UI Presentation Layer)**
   - **`App.vue`**: Declarative shell displaying `TopNavbar`, `UserProfileCard` or `WelcomePage`, `ConnectedDevicesList`, and `AppFooter`. Handles viewport safe-areas and responsive padding.
   - **`AppFooter.vue`**: Subtle static footer presenting the build git commit version with bottom safe-area offset (`pb-safe`).
   - **`AppDialog.vue`**: Universal dialog shell (`variant="dialog" | "drawer"`) that renders a mobile **Bottom Sheet** on `< sm`, and either a centered modal (`dialog`) or a full-height right-side sticky-header drawer (`drawer`) on desktop (`>= sm`).
   - **`AddDeviceModal.vue` / `RepairDeviceModal.vue`**: Dialogs for pairing new devices and re-authorizing existing devices with 44px touch targets.
   - **`ConnectedDevicesList.vue`**: Container for paired mobile devices with responsive header layout.
   - **`DeviceItemRow.vue`**: Device card featuring 2-button bottom action grid on mobile screens for thumb-friendly Re-pair and Manage workflows.
   - **`DeviceManageView.vue`**: Manage view with reactive `useDeviceWidgets` token handling and a unified **Device Widgets** list containing Weather, Stocks & Markets, and Caller (`walkie_talkie`). Caller remains visible with a disabled banner when toggled off.
   - **`WalkieTalkieSettings.vue`**: Caller groups management panel embedded inside the Device Widgets Caller row, using portaled `<AppDialog variant="drawer">` panels for Create, Manage, Add device (6-box segmented PIN input), Rename, and Delete with inline error alerts and non-truncated mobile member status rows.
   - **`StockPickerModal.vue`**: Unified **All Markets** stock/crypto/index search and Currency Pair picker (without market filter pills or Popular Pairs chips), with responsive mobile stacking for the From/Swap/To selectors.

6. **`src/styles/` (Modular Styling)**
   - **`theme.css`**: Tailwind CSS v4 `@theme inline` palette mappings, `:root` light mode variables, `.dark` mode variables, and safe-area inset custom properties (`--safe-area-top`, `--safe-area-bottom`, `--safe-area-left`, `--safe-area-right`).
   - **`components.css`**: Reusable component classes (`.nav-link`, `.nav-link-active`, `.touch-target`, `.no-scrollbar`) and Tailwind v4 `@utility` safe-area rules (`pb-safe`, `pt-safe`).
   - **`style.css`**: Core entry point importing Google Fonts, Tailwind, animate-css, and child stylesheets.

---

## 4. Key Workflows

### Authentication Flow
1. User clicks the Google Sign-In button rendered by `googleIdentity.ts`.
2. Google returns a signed ID token credential.
3. `useAuth` receives the credential and calls `authApi.exchangeGoogleCredential`.
4. The backend validates the token, provisions the user, and returns user data.
5. `sessionStorage.persistSession` persists the user and credential into `localStorage`.
6. `useDevices.fetchDevices` is triggered immediately to populate connected devices.

### Live Device List (Durable Object hub)
1. Login also plants an `HttpOnly` session cookie (REST keeps the bearer header). `useDevices` opens one WebSocket to `GET /api/devices/live`, which the Worker authenticates from that cookie and proxies to the per-user `DevicesHubObject`.
2. On `revoked`/`disconnected` events the named row is filtered out at once; on `authorized` the list re-fetches once for full row details.
3. The hub stores a `revision` counter and `last_event`; after a reconnect the dashboard replays a single missed event or re-fetches when the revision gap is larger. Sign-out closes the socket and expires the cookie via `POST /api/auth/logout`.

### Device Pairing Flow
1. User clicks **Add Device** in `TopNavbar` or `ConnectedDevicesList`.
2. `AddDeviceModal` opens with two options:
   - **6-Character Code**: User inputs the 6-character shortcode shown on their mobile device via `DeviceCodeForm`.
   - **Camera Scanner**: User activates webcam scanner via `DeviceCameraScanner` to scan the QR code displayed on the mobile device.
3. Modal calls `useAuth().authorizeDevice(code, deviceName)`.
4. `deviceApi.authorizeDeviceApi` posts the code with the user's Bearer token to `/api/auth/device/authorize`.
5. On success, `useDevices.fetchDevices` reloads the list, displaying the newly paired device.

### Device Re-pairing Flow
1. User clicks **Re-pair** on an expired or unlinked device row.
2. `RepairDeviceModal` opens with direct code input or QR scanner.
3. As soon as a 6-character code (or 32-character session ID) is entered, auto-submission triggers `reauthorizeDevice` immediately, while keeping the explicit submit button available below for manual triggering.
4. On success, `useDevices.fetchDevices` updates device status and the modal automatically dismisses.

### Widget & Mobile Viewport Enhancements
- **Unified Device Widgets**: Weather, Stocks & Markets, and Caller (`walkie_talkie`) are registered in `WIDGET_REGISTRY` (`src/widgets/registry.ts`) and rendered inside one **Device Widgets** list in `DeviceManageView.vue` (added via the "Add widget" dropdown).
- **Mobile Viewport Scrolling**: Mobile layout uses dynamic viewport height units (`100dvh`), `pb-safe`, and generous bottom margin (`pb-28 sm:pb-10`) to ensure content is fully scrollable past mobile browser bars.
- **Upward Slide Dialogs**: `AppDialog.vue` renders mobile sheets with native upward slide animations (`slide-in-from-bottom` / `slide-out-to-bottom`) and blurred overlays.

---

## 5. Build and Verification Commands

```bash
# Type check and build production bundle
npm run build

# Start local development server
npm run dev

# Preview production build locally
npm run preview
```

