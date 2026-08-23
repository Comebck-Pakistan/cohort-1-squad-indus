# Sweet Tooth
### Pakistan's Home Baker Platform

## UI/UX REQUIREMENTS DOCUMENT
Design system, icon spec, inspiration sources, UI/UX requirements

| | |
|---|---|
| **1.0** | Draft — Comebck Pakistan Cohort 1 |
| **Sweet Tooth** | July 2026 |
| **Squad — Comebck Pakistan** | Squad, Mentors, Judges |

---

## 1. Design Inspiration — Where to Look

Research finding: the best product designers don't invent from nothing — they synthesise from the best existing work and then diverge into something original. These are the exact sources to study for each design problem Sweet Tooth faces.

| Design problem | Where to look | What to steal (legally) |
|---|---|---|
| **Baker card design** | Pinterest: "food marketplace card UI 2025" · Dribbble: "artisan food app design" · Behance: "home chef marketplace" | Card proportion (4:3 image), trust signal placement (rating top-left, price bottom-right), hover state with soft shadow lift |
| **Product photography style** | Pinterest: "home baked goods photography" · "flat lay bakery" · "natural light cake photography" | Warm lighting, cream/marble backgrounds, overhead angle. Show products, not people, on product cards. |
| **Dashboard layout** | Linear.app (sidebar + content) · Stripe Dashboard · Shopify Admin · Vercel Dashboard | Left sidebar navigation, single metric hero, progressive disclosure of secondary data |
| **Agent chat widget** | Intercom Messenger · Crisp chat · WhatsApp Web interface | Message bubble design, typing indicator, product card within chat, agent avatar treatment |
| **Color palette reference** | Cadbury brand guidelines (purple+gold) · Etsy design system (warm + trustworthy) · Deliveroo (premium food) | Purple as primary, gold as accent, cream as background. Never copy exact Cadbury shade — use #4A0E8F not #4A154B. |
| **Typography pairing** | Google Fonts specimen page: Playfair Display + DM Sans · Medium food publications | Serif for personality (headings), sans-serif for clarity (body). Same pairing as NYT Cooking. |
| **Empty states** | Dribbble: "empty state illustration" · Growth.design case studies | Small branded illustration + specific message + single CTA. Never just "No data found." |
| **Mobile bottom nav** | iOS Human Interface Guidelines · Material Design 3 · Deliveroo mobile | 4 tabs max, active state with icon+label, inactive with icon only, 56px height |
| **Icon style** | Feather Icons (open source, 2px stroke) · Heroicons (MIT license) · Phosphor Icons | Outline style, 24px grid, 2px stroke, 2px corner radius. Consistent across entire product. |
| **Loading / skeleton screens** | Shopify Polaris skeleton components · Facebook placeholder cards | Skeleton matches exact layout of loaded content. Shimmer animation, no spinners. |

### Pinterest Boards to Create

- **Board 1: "Baker Marketplace UI"** — save: food marketplace cards, artisan shop layouts, home chef platforms
- **Board 2: "Baker Photography Style"** — save: natural light baked goods, cream backgrounds, overhead flat lays
- **Board 3: "Dashboard Inspiration"** — save: Stripe, Linear, Shopify Admin screenshots
- **Board 4: "Pakistani Design Aesthetic"** — save: warm colors, Urdu typography, local brand identities
- **Board 5: "Chat Widget Design"** — save: Intercom, Crisp, in-app chat patterns

---

## 2. Icon System — Full Specification

All icons follow one style: 24×24px grid, 2px stroke weight, 2px corner radius (rounded), outline default, filled for active states only. Source library: Feather Icons (MIT license — free to use commercially). Every icon has a minimum 44×44px touch target. Never use emoji as icons in any UI context.

### 2.1 Navigation Icons — Baker Dashboard

| Icon name | Feather icon ref | Meaning | Active state treatment |
|---|---|---|---|
| **Dashboard** | grid (2x2 squares) | Home — today's KPIs and order feed | Fill squares with gold #F5C518 on deep plum bg |
| **Orders** | file-text | Order list and status pipeline | Fill with gold on deep plum |
| **Catalog** | shopping-bag | Product catalog and stock control | Fill with gold on deep plum |
| **Payments** | credit-card | COD tracking and subscription fees | Fill with gold on deep plum |
| **Analytics** | activity (pulse line) | Revenue charts and reports | Stroke gold on deep plum |
| **Customers** | users | Customer directory and CRM | Fill with gold on deep plum |
| **Calendar** | calendar | Delivery calendar and capacity | Fill with gold on deep plum |
| **Integrations** | share-2 (network) | WhatsApp, Instagram, channel setup | Fill with gold on deep plum |
| **Settings** | settings (gear) | Profile, policies, subscription plan | Stroke gold on deep plum |
| **Agent status** | shield (active=green, paused=red) | Agent on/off indicator — top bar | Green fill when active, red fill when paused |

### 2.2 Status Icons — Order Pipeline

| Status | Icon | Color | Badge background |
|---|---|---|---|
| **New — needs action** | alert-circle (exclamation in circle) | #D97706 amber | #FEF3C7 amber light |
| **Confirmed** | check (single checkmark) | #1D4ED8 blue | #DBEAFE blue light |
| **In production** | tool (wrench) | #7C3AED purple | #F3E8FF purple light |
| **Out for delivery** | truck | #059669 green | #ECFDF5 green light |
| **Delivered** | check-circle (circle + check) | #059669 green | #D1FAE5 green light |
| **Cancelled** | x-circle | #DC2626 red | #FEE2E2 red light |
| **Escalated — needs baker** | alert-triangle | #D97706 amber | #FEF3C7 amber light |
| **Agent active** | shield (filled) | #16A34A green | Shown in top bar only |
| **Agent paused** | shield-off | #DC2626 red | Shown in top bar banner only |

### 2.3 Marketplace Icons — Buyer Facing

| Icon | Feather ref | Where used | Size in context |
|---|---|---|---|
| **Search** | search (magnifying glass) | Search bar, search results page header | 20px in search bar input |
| **Location pin** | map-pin | City/area selector, baker card delivery badge | 16px inline with text |
| **Star rating** | star (polygon) | Baker cards, product cards, review display | 16px filled gold for filled, empty for unfilled |
| **Heart / wishlist** | heart | Save baker button on profile | 24px, stroke default, filled on save |
| **Cart** | shopping-cart | Cart icon in nav bar + sticky footer button | 24px nav, 20px inline in sticky footer |
| **Chat** | message-circle | Open marketplace agent chat widget | 24px floating button + 20px in nav when relevant |
| **Clock / lead time** | clock | Product card — "Ready in 2 days" | 14px inline with "Ready in X days" text |
| **Active indicator** | circle (filled, animated pulse) | Baker card "Active today" badge | 8px dot with CSS pulse animation, green |
| **Chevron right** | chevron-right | "View full profile", pagination, breadcrumbs | 16px, gray, no label needed |
| **Filter** | filter (funnel) | Search results filter bar toggle on mobile | 20px, purple when active filters applied |

---

## 3. Typography Requirements

### Font Families

| Font | Specification and usage |
|---|---|
| **Playfair Display (heading)** | Google Fonts, free. Use for: logo wordmark, page H1, baker business names on profiles, major section headers. Weights: 400 (italic for tagline), 700 (bold for headings). Never use for body text, buttons, or dashboard content. |
| **DM Sans (body + UI)** | Google Fonts, free. All UI text below H1: body, labels, buttons, dashboard, agent messages, prices, tags. Weights: 300 (light captions), 400 (body), 500 (medium labels), 600 (semibold CTAs), 700 (bold — avoid, too heavy). Variable font — one file covers all weights. |
| **DM Mono (code + technical)** | Google Fonts, free. Use only for: webhook URLs in integration page, transaction IDs in payment tracking, API tokens in baker settings. Never for readable content. |
| **Noto Nastaliq Urdu (Urdu language)** | Google Fonts, free. When UI language switched to Urdu. Minimum 18px — Nastaliq needs more space than Latin. RTL layout applied. Baker bio and policies display in whatever language baker wrote them. |

### Type Scale

| Text level | Size + weight + color | Usage |
|---|---|---|
| **Display/H1** | 48px mobile / 64px desktop · 700 · Playfair Display · #2E0860 | Homepage hero: "Find your home baker" |
| **H2** | 32px / 700 · DM Sans · #1A0A2E | Section headers, baker business name large |
| **H3** | 24px / 600 · DM Sans · #1A0A2E | Product category names, card headers, dashboard section titles |
| **H4 / UI heading** | 18px / 500 · DM Sans · #1A0A2E | Product names in listings, order items, form labels |
| **Body large** | 16px / 400 · DM Sans · #1A0A2E | Baker bio, product descriptions, review text |
| **Body regular** | 14px / 400 · DM Sans · #6B7280 | Metadata, delivery info, dates, secondary labels |
| **Caption** | 12px / 400 · DM Sans · #6B7280 | Timestamps, helper text, legal notes |
| **Button** | 16px mobile / 14px dashboard / 500 · DM Sans · white on purple, #2E0860 on gold | All button labels — no ALL CAPS except badge text |
| **Price** | 18px (listing) / 24px (cart) / 600 · DM Sans + tabular-nums · #1A0A2E | "PKR" in 400, number in 600. Tabular nums for alignment. |
| **Badge/tag text** | 11px / 700 / ALL CAPS · DM Sans · contextual | Status badges only. Category tags: sentence case. |

---

## 4. Color System

| Color name + hex | Usage | WCAG contrast on white / on purple |
|---|---|---|
| **Royal Purple #4A0E8F** | Primary brand. All main CTAs, logo, nav, key UI. The Cadbury-inspired anchor. | N/A on white (use white text on purple) / white on purple: 9.2:1 ✓ |
| **Gold Foil #F5C518** | Primary accent. Stars, badges, highlighted CTA, all text on purple bg. | "Gold on purple" passes at 3.6:1 for large text. Use 18px+ on purple. |
| **Deep Plum #2E0860** | Headlines, footer, dark sidebar bg. Deeper than Royal Purple. | N/A — use white text on this. |
| **Vivid Violet #7B2FBE** | Hover states, secondary buttons, gradients. Lighter companion. | White text on Vivid Violet: 6.8:1 ✓ |
| **Cream Silk #FDF8F0** | Page backgrounds, warm surfaces. | Deep Plum on Cream: 14.2:1 ✓ · Royal Purple on Cream: 8.7:1 ✓ |
| **Lavender Mist #F3EAFF** | Card bg, form fields, hover areas, table row alternation. | Deep Plum on Lavender: 12.1:1 ✓ |
| **Strawberry Pink #E8538A** | Occasion tags (birthday/Eid/wedding), review prompts, feminine accent. | White on Strawberry: 3.9:1 — use for decorative only, not body text. |
| **Midnight Chocolate #1A0A2E** | All body text, headings below H1. Never pure #000. | On white: 18.4:1 ✓ · On cream: 16.2:1 ✓ |
| **Success Green #16A34A** | Delivered status, stock available, payment confirmed. States only. | White on green: 4.6:1 ✓ |
| **Error Red #DC2626** | Out of stock, payment failed, form errors. States only — never decorative. | White on red: 4.5:1 ✓ |

---

## 5. Layout & Spacing

### 5.1 Grid System

| Breakpoint | Columns / Gutter / Margin / Max-width |
|---|---|
| **Mobile (0–639px)** | 4 columns · 16px gutter · 16px outer margin · 100% width |
| **Tablet (640–1023px)** | 8 columns · 20px gutter · 24px outer margin · 100% width |
| **Desktop (1024px+)** | 12 columns · 24px gutter · 32px outer margin · 1100px centered |

### 5.2 Spacing Scale — 4px base, all values multiples of 4

| Token | px value | Primary usage |
|---|---|---|
| **space-1** | 4px | Icon-to-text gap, chip internal padding |
| **space-2** | 8px | Badge padding, compact list row gap |
| **space-3** | 12px | Card internal padding mobile |
| **space-4** | 16px | Card padding standard, outer margin mobile, section gap |
| **space-5** | 20px | Card padding desktop, form field gap |
| **space-6** | 24px | Between card groups, dashboard section division |
| **space-8** | 32px | Page section vertical padding, outer margin desktop |
| **space-12** | 48px | Hero section padding, major page divisions |
| **space-16** | 64px | Between homepage sections |
| **space-20** | 80px | Footer top padding, maximum layout gap |

### 5.3 Shadow System — Purple-tinted, never black

| Shadow level | CSS value + usage |
|---|---|
| **xs** | `0 1px 3px rgba(74,14,143,0.08)` — dividers, subtle separation |
| **sm (card)** | `0 2px 8px rgba(74,14,143,0.10)` — baker cards, product cards at rest |
| **md (hover)** | `0 4px 16px rgba(74,14,143,0.14)` — cards on hover state |
| **lg (modal)** | `0 8px 32px rgba(74,14,143,0.18)` — modals, dropdowns, popovers |
| **xl (floating)** | `0 16px 48px rgba(74,14,143,0.22)` — chat widget, sticky mobile footer |

---

## 6. Sweet Tooth Language System — Full Vocabulary

Every word on every screen is chosen deliberately. This is the Sweet Tooth dictionary. All squad members writing copy must use this vocabulary. When in doubt, ask: *"Would a home baker in Karachi understand this in 3 seconds?"*

### 6.1 Hook Words — Unique to Sweet Tooth

| Hook word | Where used | The feeling it creates |
|---|---|---|
| **"Ghar ka meetha"** | Urdu tagline, WhatsApp messages, social media | Homemade sweet — most trusted phrase in Pakistani food culture. Immediately signals authenticity. |
| **"Your baker"** | Agent conversations, buyer copy, confirmations | Possessive creates intimacy. Not "a baker" — "your baker." A personal relationship, not a transaction. |
| **"Made while you slept"** | Baker dashboard morning digest headline | The agent worked overnight. Sana wakes up to handled DMs and confirmed orders. Gratitude + wonder. |
| **"Your regulars"** | Customer tracking section label | Not "repeat customers." Language of a neighborhood bakery. These people come back. |
| **"Handled"** | Daily digest — "47 DMs handled" | Active, competent. Not "processed" or "responded to." The agent handled it. Done. |
| **"The sweet spot"** | Baker milestone messages | A pun used once per notable milestone. "You hit your sweet spot this Eid — PKR 84,000." |
| **"A new face at the door"** | Notification for first-time buyer | Warm metaphor for a neighborhood bakery. Makes customer acquisition feel human. |
| **"Your kitchen, your rules"** | Baker settings section header | Empowerment. Sana sets her own prices, policies, hours. Platform serves her. |
| **"Khushboo"** | Internal product evaluation language | Urdu for fragrance. When evaluating a design: "does this have khushboo?" Warm and real, or cold and corporate? |
| **"Koi nahi mila"** | Agent escalation message (Urdu) | Nobody answered — honest, warm, escalates. Never "Error" or "Query failed." |

### 6.2 Button Labels — Always action + outcome, never generic

| Generic label (banned) | Sweet Tooth label (use this) |
|---|---|
| **"Submit"** | "Place my order" / "Confirm — PKR 2,200" / "Send my request" |
| **"Click here"** | "Tap to see Sana's menu" / "Open your orders" / "View full profile" |
| **"Next"** | "Continue to delivery details" / "Review my order" |
| **"Confirm"** | "Confirm — PKR 2,200 COD" (include price in confirmation button) |
| **"Cancel"** | "Go back and change my order" (softer, less alarming as text link) |
| **"Sign up"** | "Start free — 30 days" |
| **"Log in"** | "Enter with WhatsApp" |
| **"Save"** | "Save changes" / "Update menu" / "Save my catalog" |
| **"Delete"** | "Remove this product" (always secondary, never primary CTA) |
| **"Learn more"** | "See how it works" / "Read Sana's full story" |

### 6.3 Error Messages — Solution-first, never blame

| Generic error (banned) | Sweet Tooth error (use this) |
|---|---|
| **"Error 404 — Page not found"** | "We can't find this page. Try going back or searching for a baker." |
| **"Error saving. Try again."** | "Something went wrong saving your catalog. Your changes are safe — try again." |
| **"Invalid input"** | "That address looks incomplete — try including house number and street name." |
| **"Connection failed"** | "We're having trouble connecting. Check your internet and try again." |
| **"Agent unavailable"** | "Sana's assistant is taking a short break. Send her a WhatsApp directly — she'll respond soon." |
| **"Payment failed"** | "That payment didn't go through. Try again or use a different JazzCash number." |
| **"Out of stock"** | "Sana's sold out of this right now. She'll be restocked soon — save her to get notified." |

---

## 7. Accessibility Requirements — WCAG 2.1 AA

| Requirement | Implementation |
|---|---|
| **Color contrast minimum 4.5:1** | All body text on white/cream backgrounds. All text on purple backgrounds. Tested with Stark (Figma plugin) before every release. |
| **Touch target minimum 44×44px** | All interactive elements. Buttons: min-height 44px. Star rating: 44px tap area per star. Small icons always paired with text label. |
| **Focus states visible** | 3px purple focus ring on all interactive elements. Visible in keyboard navigation and screen reader modes. |
| **Screen reader support** | Semantic HTML. aria-label on icon-only buttons. aria-live regions for order updates and agent messages. Product image alt text required at upload. |
| **Reduced motion support** | `@media (prefers-reduced-motion: reduce)`: disable cart animation, confetti, skeleton shimmer. Replace all transitions with instant state changes. |
| **Urdu RTL support** | `direction:rtl` applied to body when Urdu selected. All flexbox/grid uses logical properties (`margin-inline-start` not `margin-left`). RTL tested before every release. |
| **Minimum font size** | 12px absolute minimum. Urdu (Noto Nastaliq) minimum 18px — complex script needs more space. |
| **No color-only information** | Status badges always have icon + color + text label. Never rely on color alone to convey state. |
