---
name: rsecurity
description: Combined web security skill. Use when a website or web app handles user input, forms, auth, sessions, payments, file uploads, API routes, secrets or third-party scripts, and before deploying - threat modeling, input validation, XSS and CSRF protection, SQL/NoSQL injection, authentication and authorization checks, security headers (CSP, HSTS, frame-ancestors), cookie flags, rate limiting and bot protection on forms, secrets management, dependency audits, and a pre-deploy security checklist. Merges security-and-hardening and security-review.
---

# rsecurity: safe by default

Two skills merged. Even a marketing site has a contact form, third-party scripts and a deploy pipeline to protect.

## 1. Threat model first (5 minutes)

List entry points (forms, API routes, uploads, auth, webhooks, query params), what's valuable (user data, admin access, payment, the domain's reputation), and who might attack (spam bots, credential stuffing, XSS via user content). Harden those first.

## 2. Trust boundaries

Everything from the browser, URLs, headers, webhooks, third-party APIs and files is untrusted until validated **on the server**. Client-side validation is for UX only.

## 3. Controls checklist

- **Input:** schema-validate every input server-side (Zod/Valibot), whitelist types, lengths and formats; reject unexpected fields.
- **Injection:** parameterized queries or an ORM, never string-built SQL; no `eval` or dynamic code from input; safe shell calls without user strings.
- **XSS:** framework escaping on by default; never `dangerouslySetInnerHTML` / `v-html` with user content unless sanitized (DOMPurify); validate URLs (no `javascript:`); Content Security Policy.
- **CSRF:** SameSite cookies plus CSRF tokens or same-origin checks on state-changing requests (Server Actions include origin checks; custom routes need them).
- **Auth:** use a proven library or provider; hash passwords with Argon2id/bcrypt; secure session cookies (`HttpOnly`, `Secure`, `SameSite=Lax`); MFA available for admin; generic login errors; lockout or throttling.
- **Authorization:** check permissions on the server for every request and every object (no IDOR); deny by default.
- **Forms and spam:** rate limit per IP and per account; honeypot field plus a privacy-friendly challenge (Turnstile, hCaptcha) on public forms; validate email before sending anything to it; never reflect form input into emails unescaped.
- **Uploads:** check type by content, size limits, random names, store outside the web root or in object storage, serve with `Content-Disposition` and correct type.
- **Secrets:** in environment variables or a secret manager, never in the repo or client bundle (`NEXT_PUBLIC_`/`VITE_` vars are public); `.env` in `.gitignore`; rotate anything that leaked.
- **Headers:** `Content-Security-Policy` (start report-only, nonce-based scripts), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `frame-ancestors 'none'` (or `X-Frame-Options: DENY`).
- **Errors and logs:** no stack traces to users; log security events without passwords, tokens or full card data.
- **Dependencies:** lockfile committed, `npm audit` / Dependabot or Renovate, remove unused packages, pin third-party scripts and use SRI where possible.
- **Payments:** hosted checkout or provider elements (Stripe Checkout/Elements); never touch raw card data; verify webhooks by signature.

## 4. Pre-deploy checklist

Secrets scan of the repo and build output; security headers verified on the deployed URL (securityheaders.com or curl -I); HTTPS with redirect; admin and preview routes protected; rate limits on; error pages generic; dependency audit clean or triaged; backups and rollback ready (`rdeploy`).

## 5. Review output

Findings as: severity (critical, high, medium, low), location (`file:line` or URL), the issue, an exploit sketch in one line, and the fix. Never claim "secure"; say what was checked.

## Sources

| Need | File |
| --- | --- |
| Threat-model-first process, three-tier boundaries, hardening controls, verification | `~/.claude/skills/security-and-hardening/SKILL.md` |
| Security checklist with code examples, security tests, pre-deploy list | `~/.claude/skills/security-review/SKILL.md` |

## outside skills

paths under `~/.claude/skills/` above are other people's skills, not bundled here because they came without a license. they get read if installed, and if not, the rules in this file are enough on their own. `../../external-sources.json` lists them
