# Restaurant Growth OS — Phase 1

Multi-tenant Restaurant SaaS platform built with **React + Vite + TypeScript**, **Supabase + PostgreSQL (RLS)**, **Tailwind CSS**, **English & Tamil i18n**, and **Vercel**.

## Architecture & Route Groups

1. **Public SaaS Website**: `/`
2. **Authentication & Self-Service Onboarding**: `/login`, `/signup`, `/onboarding`
3. **Restaurant Owner Dashboard**: `/dashboard`, `/dashboard/profile`, `/dashboard/domains`, `/dashboard/billing-readiness`, `/dashboard/audit`
4. **Platform Administrator (Super Admin)**: `/admin`, `/admin/tenants`, `/admin/domains`, `/admin/audit`
5. **Restaurant Storefront**: `/r/:slug` (plus automatic custom-domain hostname resolution)

## Database Migrations (`supabase/migrations/`)

1. `202612140001_core_profiles_and_platform_roles.sql`
2. `202612140002_restaurants_memberships_and_subscriptions.sql`
3. `202612140003_custom_domains_and_audit_logs.sql`
4. `202612140004_onboarding_domain_and_admin_rpcs.sql`

## Local Development

1. Copy `.env.example` to `.env.local` and configure:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
2. Install dependencies and start dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Run production build:
   ```bash
   npm run build
   ```
4. Run security tests:
   - Route/i18n + live anon PostgREST boundary tests:
     ```bash
     npx vitest run tests/security/auth-routes.test.tsx tests/security/anon-postgrest.test.ts
     ```
   - Full live authenticated E2E security suite (requires `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` or Confirm Email disabled in Supabase Auth):
     ```bash
     npm run test:security
     ```
   - Transactional PostgreSQL RLS & RPC verification (`supabase/tests/rls_security_verification.sql`).

## Vercel Deployment

1. Connect the repository to Vercel (or run `vercel --prod`).
2. Set Environment Variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL` (Config)
   - `VITE_SUPABASE_ANON_KEY` (Config)
   - `VITE_PLATFORM_DOMAIN` (Config, optional)
   - `VITE_VERCEL_CNAME_TARGET` (Config, default `cname.vercel-dns.com`)
   - `SUPABASE_URL` (Config — server-side for `/api/verify-domain`)
   - `SUPABASE_SERVICE_ROLE_KEY` (Secret — server-side ONLY, never `VITE_*`)
3. `vercel.json` handles SPA rewrites while preserving `/api/*` endpoints and security headers.
