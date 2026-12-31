# GitChat

A responsive, GitHub-inspired peer-to-peer messenger.

## Architecture

- **Client:** React + TypeScript + Vite.
- **Identity:** GitHub OAuth handled by the signaling server; OAuth secrets stay server-side.
- **Signaling/presence:** WebSocket server.
- **Transport:** WebRTC data channels for peer-to-peer messages and file transfer; WebRTC media tracks for audio/video calls.
- **Local data:** IndexedDB stores conversations on each device. In a P2P design, message history is not centrally backed up.
- **Account limit:** enforced by the server configuration.

## Development

Requirements: Node.js 20+.

```sh
cp .env.example .env
npm install
npm run dev
```

The Vite client runs on http://localhost:5173 and the signaling/API server on http://localhost:8787.

Configure a GitHub OAuth App with callback URL `http://localhost:8787/auth/github/callback`, then set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in `.env`.

## Important limitations

- The signaling server must be reachable by both peers. For production, deploy it behind HTTPS/WSS.
- WebRTC connectivity can require STUN/TURN. Configure `VITE_STUN_URL` and `TURN_URL`/`TURN_USERNAME`/`TURN_CREDENTIAL` for networks that block direct connectivity.
- P2P message history is stored locally, not on the signaling server. If both peers are offline, delivery waits until a peer reconnects; this first version does not promise durable server-side delivery.
- Mesh group calls and group data channels have practical participant limits. A production-scale group-call service would need an SFU.
- CSS themes can be selected in-app; custom CSS is imported locally by the browser and is not uploaded to the server.

## Scripts

- `npm run dev` — client and server in development.
- `npm run build` — type-check and build the client.
- `npm run start` — run the production signaling server.
