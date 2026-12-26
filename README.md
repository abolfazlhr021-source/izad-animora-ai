# IZAD Animora AI

Persian-first, mobile-friendly AI image creation studio on Cloudflare Workers.

## Current repository features
- Persian RTL responsive interface
- Email registration and login with PBKDF2 password hashing
- HttpOnly, Secure, SameSite=Lax session cookies
- FLUX.1 Schnell image generation through Cloudflare Workers AI
- Asynchronous AI Horde fallback queue when the primary provider fails
- Persistent queued-job status and browser-side polling
- Private user-scoped image storage in Cloudflare R2
- User-scoped generation history and deletion backed by D1
- Initial daily per-user generation cap
- Input validation tests using Node.js built-in test runner

## Setup and deployment
Follow [DEPLOY-FA.md](./DEPLOY-FA.md) carefully. Do not deploy until the D1 database ID is configured and all required Cloudflare resources exist.

## Current limitations
The Cloudflare Workers AI primary provider and asynchronous AI Horde fallback are implemented in code. AI Horde uses a shared public queue, so priority and completion time are not guaranteed. Optional Stability AI/Runware BYOK, per-provider quota tracking, and provider health settings remain pending. Payments, subscriptions, video generation, email verification, password reset, automated abuse controls, and an independent security audit are also not implemented. Do not treat this repository as production-ready.

## Development
Requires Node.js 20 or newer.

```bash
npm test
```

Never commit API tokens, passwords, .env files, or other secrets.
