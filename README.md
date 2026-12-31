# GitChat

A responsive, GitHub-inspired peer-to-peer messenger. The static frontend is designed for **GitHub Pages**.

## Hosting model

- **GitHub Pages:** serves the React/Vite static frontend only.
- **External signaling service:** required for WebSocket presence and WebRTC offer/answer/ICE exchange. Pages cannot host a WebSocket backend.
- **WebRTC:** intended transport for direct messages, files, voice messages and audio/video calls.
- **GitHub OAuth:** must be completed through a safe public-client flow or an external auth service. Never put a GitHub OAuth client secret in Pages frontend code.
- **Account limit:** must be enforced by the external identity/signaling service. A client-side-only limit is not secure.

## Current implementation status

The repository currently contains the initial responsive UI foundation: GitHub-inspired dark/light themes, Midnight and Liquid Glass appearance presets, a custom CSS preview loader, conversation list, local demo messages, composer and responsive mobile layout.

**This is not yet a production-ready messenger.** The current UI does not establish peer connections, authenticate users, synchronize messages, upload files to peers, or make calls. The composer is a local preview only. These features require the external signaling/auth infrastructure described above.

## Development

Requirements: Node.js 20+.

```sh
npm install
npm run dev
npm run build
```

## GitHub Pages deployment

The workflow at `.github/workflows/pages.yml` builds the Vite app and deploys the generated `dist/` directory. It runs on pushes to `main` and `feat/gitchat-p2p-messenger`, and can also be started manually.

In repository settings, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. The workflow publishes the root landing page and the web app under `/app/`.

For local project preview, run `npm run dev`.

## External service configuration

Copy `.env.example` to `.env` for local Vite configuration. Set `VITE_SIGNALING_URL` to a deployed secure WebSocket endpoint (WSS). Configure STUN/TURN there as needed. Values prefixed with `VITE_` are public and must never contain secrets.

A production signaling service must:
- authenticate GitHub identities server-side or validate a secure public-client OAuth flow;
- enforce the configured account cap and rate limits;
- relay WebRTC signaling messages and presence only;
- avoid storing message plaintext if the product promises P2P privacy;
- support STUN/TURN configuration and abuse protection.

P2P group mesh is suitable only for small groups. Larger group calls require an SFU, which is an external media service and not hosted by GitHub Pages.
