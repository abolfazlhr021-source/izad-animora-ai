# IZAD Animora AI

Persian-first, mobile-friendly AI image creation studio built on Cloudflare Workers AI.

## Included
- Persian responsive web interface
- Email registration and login with PBKDF2 password hashing
- HttpOnly, Secure session cookies
- FLUX.1 Schnell image generation through Workers AI
- Private image storage in Cloudflare R2
- User-scoped generation history and deletion backed by D1
- Initial per-user daily generation cap

## Infrastructure
Cloudflare Workers + Workers AI + D1 + R2. See DEPLOY-FA.md for setup instructions.

## Not yet implemented
Payments, subscriptions, video generation, email verification, password reset, and independent security audit. Do not treat this repository as production-ready until the deployment guide's tests and security work are complete.

Never commit API tokens, passwords, .env files, or other secrets.
