# Project memory

## Product intent & audience

- Mora Bites: real, functional e-commerce site for gummy snacks/treats; Spanish-language UI. Core flows: catalog with category filters, interactive cart, order via WhatsApp deep link, "Próximamente" launches section, public suggestion mailbox, secure admin panel.
- Admin panel manages: products (create/edit/hide/delete, photos), categories, news/novedades, promotions, feedback/comments, WhatsApp number, admin signup code, and notification settings.
- Audience: youthful Spanish-speaking customers ordering via WhatsApp; no online payments. Owner uses a tablet; tablet usability is first-class, but content must render identically for all visitors regardless of device (owner reported published number/images not appearing on PC — treat as a visibility/sync bug priority).
- Tech: Vite + React, Supabase for data, images, settings, auth. Free-tier services preferred. `@/` path alias, Lucide icons only (per `.bolt/prompt`).
- Onboarding: first signup via "Administración" page becomes admin; WhatsApp number and real products configured from panel.

## Brand personality & voice

- Playful yet elegant; youthful, modern, appetizing ("the craving doesn't ask permission" spirit). Logo: navy monkey with glasses holding a blackberry on cream background — central brand element.

## Visual design & UX direction

- Palette: navy blue, cream, white, holographic accents from gummy packaging. Elegant display headings, simple sans body. Smooth animations, attractive product cards, fully responsive, mobile-first.
- Responsive header: WhatsApp contact (number + "Contáctanos para tus antojos") adapts to device width/orientation — beside logo on wide screens, visible strip below logo on tablets/narrow; never hidden behind a menu; correct in portrait and landscape.
- New planned sections: Promociones; public Buzón styled like YouTube/TikTok comment feeds (comment cards with display name, timestamp-like feel, personalized owner label/badge); in-app notification settings section for users.

## Decisions, constraints & rationale

- Header/WhatsApp visibility is device-adaptive rather than in a collapsible menu (owner's tablet issue). Also verify PC visibility — content published must show for everyone.
- Planned mailbox rework: public comment-style feed; commenters identify via lightweight accounts (username + password only, no email); owner's comments/announcements carry a customizable label/badge.
- Lightweight accounts: username + password only, no email verification; secure credential storage still applies (Supabase, hashed passwords, no plaintext in client).
- New-comment notifications to the owner; user-facing settings to enable/disable notifications for new site content (promotions, products, news).
- Admin account creation gated by a customizable invite code editable from the admin panel (never hardcode the code; store securely server-side).
- Supabase RLS: closed default; public read for catalog + now public read for mailbox/comments, insert-only for new comments; everything else admin/authenticated only.
- No sample/placeholder products; catalog starts empty, filled via admin. No payment processing.
- WhatsApp number editable from admin settings, persisted in DB, not hardcoded.
- Previous run ran out of tokens before implementing the new features; current build compiles with existing flows only — new features are pending implementation.

## Open questions & assumptions

- How to implement lightweight (no-email) accounts securely in Supabase (custom auth table + sessions vs. Supabase anonymous/phone auth) — undecided.
- Notification delivery mechanism unclear: in-app only vs. push/email to owner — assume in-app + DB-based for now.
- Comment moderation rules: can users delete/edit their own comments? Assume owner moderation via admin panel.
- Personalized owner label: exact wording/behavior configurable from admin — format TBD.
- Image storage sizing/compression limits not yet validated.
- Root cause of PC-visibility issue (RLS vs. caching) not yet diagnosed.