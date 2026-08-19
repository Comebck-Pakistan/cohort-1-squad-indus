# Sweet Tooth
### Pakistan's Home Baker Platform

## PRODUCT REQUIREMENTS DOCUMENT
No-delivery baker marketplace with AI agents

| | |
|---|---|
| **2.0** | Draft — Comebck Pakistan Cohort 1 |
| **Sweet Tooth** | July 2026 |
| **Squad — Comebck Pakistan** | Squad, Mentors, Judges |

---

## 1. Product Overview & Core Concept

Sweet Tooth is a no-delivery home baker marketplace for Pakistan. We are NOT Foodpanda. We do NOT manage delivery. We are the platform where buyers discover bakers, browse menus, talk to an AI agent, and connect directly with the baker to arrange pickup or the baker's own informal delivery — exactly as they already do on WhatsApp, but with 10x more structure and intelligence.

> **The Core Model — 3 Layers**
>
> **Layer 1: Marketplace** — buyers discover nearby bakers, browse menus, see ratings, add to cart, contact via WhatsApp or in-built agent. No platform-managed delivery.
>
> **Layer 2: AI Agent Network** — WhatsApp agent + Instagram agent + Marketplace in-built agent, all sharing one Claude API brain and the same baker catalog.
>
> **Layer 3: Baker Dashboard** — real-time orders, payment tracking, sales analytics, competitor intelligence, stock control, daily reports.

---

## 2. What Sweet Tooth Is NOT

| Assumption | Reality | Why this matters |
|---|---|---|
| **Sweet Tooth handles delivery** | No. Bakers arrange their own delivery or buyers pick up. We are the discovery + order management layer. | Removes delivery logistics cost, liability, and complexity entirely. Etsy does not deliver. Airbnb does not own the properties. We do not own delivery. |
| **Sweet Tooth is a food delivery app like Foodpanda** | No. We are a marketplace and agent platform. Think Etsy for home bakers with a WhatsApp brain. | Completely different technical and business model. No GPS tracking. No rider management. No surge pricing. |
| **Buyers pay through Sweet Tooth** | No. All payments are COD between buyer and baker directly. Platform collects subscription fees from bakers only. | Removes payment gateway complexity, PCI compliance, and trust issues around taking money before delivery. |
| **The agent manages delivery updates** | No. Agent handles: catalog Q&A, order collection (name, address, item, qty), COD confirmation. Delivery coordination happens directly between buyer and baker on WhatsApp. | Clear scope boundary prevents agent from making commitments it cannot keep. |

---

## 3. Feature Specification — Buyer Marketplace

| Feature | Description | User benefit | Priority |
|---|---|---|---|
| **Homepage** | City selector, featured bakers, product category filters, "most ordered this week" section, search bar | Buyer lands and immediately sees relevant bakers — no dead empty state ever | P0 |
| **Baker discovery** | Search by city, area (DHA/Gulshan/Clifton), product (cakes/cookies/brownies), occasion (birthday/Eid/wedding), dietary (eggless/sugarfree/nut-free) | Buyer finds right baker in under 60 seconds | P0 |
| **Nearby recommendations** | Buyer selects area → bakers who serve that area appear first, sorted by rating + order count | Location-aware results feel personalised — increases click-through rate | P0 |
| **Baker profile page** | Full menu, prices, lead times, delivery area info, rating, reviews, COD policy, profile photo, "Active today" badge | Complete purchase decision in one page — no DM required before ordering | P0 |
| **High-performing products** | "Most ordered" and "Best rated" badges on products with 10+ orders and 4.2+ rating. Shown in dedicated row at top of profile. | Social proof drives order decisions — same principle as Amazon "bestseller" badge | P1 |
| **Add to cart** | Buyer selects product, size, variant, quantity → cart. Can browse multiple products before checkout. | Structured ordering replaces chaotic DM-based order placement | P0 |
| **In-built marketplace agent** | Live chat widget on every baker profile — Claude API powered, reads baker's catalog in real time, answers questions, recommends products, adds to cart | Buyer gets instant answers without having to DM baker — converts browsers to buyers | P0 |
| **Cart & checkout** | Cart shows items, COD total, delivery area selector, delivery date picker, special instructions. Submits order to baker dashboard. | Structured order record created — baker never loses an order in a chat thread again | P0 |
| **COD order confirmation** | After checkout: buyer gets WhatsApp message from baker's agent confirming order details and COD amount. Baker sees order in dashboard. | Two-channel confirmation creates certainty — reduces "did my order go through?" queries | P0 |
| **Buyer account — order history** | All past orders across all bakers visible. Status timeline. Re-order in one tap. Review submission after delivery. | First time a Pakistani home-bakery buyer has a unified order history | P1 |
| **Personalised recommendations** | Based on order history: "You ordered chocolate cake 3 times — Sana just added a new chocolate drip variety" | Discovery feels relevant rather than generic — increases repeat visits | P1 |
| **Review system** | Star rating 1-5 + text review + product ordered. Verified buyers only (order must exist in system). Baker cannot delete reviews. | Social proof that converts new buyers — honest quality signal | P0 |
| **Wishlist / save baker** | Buyer saves baker or product. Notified when saved baker adds new product or seasonal special. | Captures non-immediate intent — drives return visits | P2 |
| **Occasion reminders** | Buyer sets: "Remind me 2 weeks before Maryam's birthday." Platform sends WhatsApp reminder. | Drives repeat orders at high-value moments | P3 |

---

## 4. Feature Specification — AI Agent Network

All three agents share one Claude API brain (claude-sonnet-4-6), one Supabase database, and one baker catalog. A buyer recognized on WhatsApp is recognized on Instagram and in the marketplace chat. The experience is seamless because the data is unified.

### 4.1 Agent Channels & Scope

| Agent | Channel & trigger | Scope |
|---|---|---|
| **WhatsApp agent** | Baker's own WhatsApp Business number. Buyer DMs baker directly. | Full scope: catalog Q&A, COD order collection, order status updates, return policy, repeat buyer recognition, human escalation. Handles baker's existing customer base. |
| **Instagram agent** | Baker's Instagram DM inbox. Buyer DMs after seeing a post or ad. | Discovery scope: answers questions from post/ad context, recommends products, collects order details, then directs buyer to WhatsApp for COD confirmation and delivery coordination. |
| **Marketplace agent** | In-built chat widget on Sweet Tooth website. Buyer on baker's profile page. | Conversion scope: answers catalog questions, surfaces high-performing products, adds to cart, handles order status lookup for returning buyers, escalates to WhatsApp for custom orders. |

### 4.2 Capability Matrix

| Capability | WhatsApp agent | Instagram agent | Marketplace agent |
|---|---|---|---|
| **Catalog Q&A** | Full | Full | Full |
| **COD order collection** | Full — name, address, item, qty, date | Partial — collects details, confirms on WhatsApp | Full — adds to cart, submits to dashboard |
| **Order status lookup** | Full — queries Supabase orders table | Not available | Full — for authenticated buyer accounts |
| **Repeat buyer recognition** | Full — by WhatsApp number | Not available | Full — by buyer account |
| **Human escalation** | Full — instant WhatsApp to baker | Full — baker notified via WhatsApp | Full — shows "Contact baker" CTA |
| **Product recommendations** | Full | Full — based on post/ad context | Full — with inline product cards in chat |
| **Return policy handling** | Full — explains policy, escalates | Refers to WhatsApp for returns | Refers to WhatsApp for returns |
| **Urdu + English support** | Full — detects language and matches | Full | Full |

---

## 5. Feature Specification — Baker Dashboard

| Module | Features | Baker benefit | Priority |
|---|---|---|---|
| **Order management** | Live order feed (Supabase Realtime), status pipeline (New→Confirmed→In Production→Out for Delivery→Delivered), order detail view, bulk status update, manual order entry, search + filter | Replaces WhatsApp thread-scrolling with one clean screen showing all orders | P0 |
| **Catalog & stock control** | Add/edit/delete products, stock toggle (instant — agent stops offering immediately), availability by date, bulk price update, product photos, featured product pin | Agent always reads live catalog — price changes and stock updates take effect on next buyer DM | P0 |
| **Payment tracking** | COD payment log per order, outstanding payments list, platform fee history, marketplace commission ledger, monthly P&L summary, payment method breakdown | First time baker sees her business finances clearly in one place | P0 |
| **Sales analytics — daily** | WhatsApp daily digest 8am: DMs handled, orders confirmed, revenue, top product, unanswered questions. Dashboard: today's KPIs (orders, revenue, agent status) | Baker starts day knowing what happened overnight without opening a browser | P0 |
| **Sales analytics — weekly** | Every Monday: this week vs last week — orders, revenue, top products, new vs repeat customers, busiest day, avg order value. WhatsApp + dashboard. | Weekly rhythm gives sense of momentum and trend direction | P1 |
| **Sales analytics — monthly** | 1st of month: full month revenue, order count, best sellers, customer retention rate, payment collection rate, net revenue. Downloadable PDF. | First time baker has ever seen a proper monthly business summary | P1 |
| **Order source tracking** | Revenue and orders split by source: baker's WhatsApp, Instagram DM, Sweet Tooth marketplace, manual entry. Trend over time. | Baker sees exactly how much value the marketplace is adding vs her own channels | P0 |
| **Customer tracking** | Customer directory (name, WhatsApp, area, orders, total spent, last order), repeat customer dashboard, at-risk customers (no order in 45+ days), customer lifetime value | Baker has a real customer list for the first time — not buried in WhatsApp history | P1 |
| **Competitor intelligence** | Area market overview, price positioning vs area average, repeat customer rate vs benchmark, seasonal comparison. Anonymised — aggregated from 5+ bakers in same area. | Baker understands competitive landscape — data no competitor without the platform can access | P2 |
| **Order calendar** | Month view with orders by delivery date, capacity color coding (green/amber/red), max orders per day setting, lead time enforcement by product | Eliminates Eid double-bookings — agent checks calendar before confirming any new order | P1 |
| **Platform fee management** | Monthly payment reminder via WhatsApp, subscription status in dashboard, grace period management, plan upgrade flow | Automated fee collection — no manual chasing of payments | P0 |
| **Seasonal intelligence** | Eid demand predictor, Pakistani occasion calendar alerts (6 weeks before Eid/wedding season/Mother's Day), pre-order flow management | Baker prepared for seasonal surges before they happen — not after | P2 |

---

## 6. Sweet Tooth Language System — Hook Words & Vocabulary

Sweet Tooth has its own vocabulary. Every word on every screen is chosen deliberately. This is not about being "fun" — it is about being distinctly Sweet Tooth. Buyers and bakers should feel they are in a world that was built specifically for them.

### 6.1 Brand Hook Words — The Sweet Tooth Vocabulary

| Hook word / phrase | Where it appears | Why this word not another |
|---|---|---|
| **Ghar ka meetha** | Urdu tagline, social media, WhatsApp messages to bakers | "Homemade sweet" — ghar (home) + meetha (sweet). The most trusted phrase in Pakistani food culture. Instantly communicates authenticity, care, and personal attention. |
| **"Your baker"** | Agent conversations, buyer-facing copy, order confirmations | Possessive creates intimacy. Not "a baker" or "the baker" — "your baker." Signals a personal relationship, not a transaction. |
| **Khushboo** | Internal product language — the feeling we create | Urdu for fragrance/aroma. We use this internally when evaluating design decisions: "does this feature have khushboo?" Does it feel warm and real, or cold and corporate? |
| **"Made while you slept"** | Dashboard daily digest headline | Implies the agent worked all night. Creates gratitude and wonder. Specifically about the agent handling DMs overnight — Sana wakes up to orders, not to unread messages. |
| **"Your regulars"** | Customer tracking section label | Not "repeat customers" — "your regulars." Language of a neighborhood bakery. These are people who come back. That word carries relationship, not analytics. |
| **"The sweet spot"** | Used for positive moments — baker hits her best revenue week | A pun that is never forced. Used once per notable milestone. "You hit your sweet spot this Eid — PKR 84,000 in one week." |
| **"Handled"** | Daily digest — "47 DMs handled" | Active voice implies competence. Not "processed" or "responded to" — "handled." The agent handled it. Done. Sana can move on. |
| **"Your kitchen, your rules"** | Baker dashboard settings section header | Empowerment language. Sana sets her own policies, prices, hours. The platform serves her, not the other way around. |
| **"A new face at the door"** | Notification when a first-time buyer orders | Warm metaphor for a neighborhood bakery. Someone new just discovered Sana. Makes new customer acquisition feel human. |
| **"Koi nahi mila"** | Agent escalation message in Urdu when it can't answer | "Nobody answered" — honest, apologetic, immediately escalates to baker. Never "Error" or "Query failed." |

### 6.2 Words We Never Say

| Banned word/phrase | Use instead |
|---|---|
| **"AI-powered"** | Never mention AI in buyer-facing copy. The agent just works. Magic is invisible. |
| **"Bot"** | "Sana's assistant" or "your assistant" — never "bot." Bot sounds cold and mechanical. |
| **"Automated response"** | "Your baker's assistant replied" — response felt personal, not automated. |
| **"User"** | "You" in buyer copy. Sana's name in baker copy. Never "user." |
| **"Seamless"** | Describe what is actually smooth. "Your order went through in 2 taps." |
| **"Leverage"** | Never. Ever. |
| **"Error 404" or any code** | "Something went wrong — try again. Your data is safe." |
| **"Submit"** | "Place my order" / "Confirm — PKR 2,200" / "Send my request" — always action + outcome |
| **"Click here"** | "Tap to see Sana's menu" / "Open your orders" — specific, directional |
| **"Processing your request"** | "One moment…" or "Getting Sana's catalog…" |

---

## 7. Revenue Model

| Plan / Revenue stream | Details |
|---|---|
| **Free trial — 30 days** | PKR 0. No JazzCash upfront. Full WhatsApp agent + basic dashboard + order management + daily digest + marketplace listing. Removes all sign-up friction. |
| **Starter — PKR 1,500/month** | Price of one custom cake order. JazzCash or Easypaisa. Includes: customer memory, basic analytics, order source tracking, marketplace visibility, review collection. |
| **Growth — PKR 3,000/month** | For bakers doing 30+ orders/month. Includes everything in Starter plus: order calendar, competitor analytics, Instagram agent, seasonal demand predictor, priority support. |
| **Marketplace commission — 5%** | Only on orders originating from Sweet Tooth marketplace. Zero commission on orders from baker's own WhatsApp or Instagram. Monthly settlement. Transparent. |

---

## 8. Success Metrics

| Metric | Week 8 | Month 6 | Month 12 |
|---|---|---|---|
| **Bakers live (agent active)** | 5+ | 30 | 100+ |
| **Buyer DMs handled by agent** | 50+ | 10,000+ | 200,000+ |
| **Agent escalation rate** | <30% | <15% | <10% |
| **Add-to-cart conversions** | 10+ | 500+ | 5,000+ |
| **Marketplace orders / total orders** | 5% | 20% | 30% |
| **Baker 30-day retention** | — | >70% | >80% |
| **MRR (subscriptions)** | PKR 0 (trial) | PKR 60,000+ | PKR 200,000+ |
| **Commission revenue** | — | PKR 30,000+ | PKR 250,000+ |
| **Buyer repeat order rate** | — | >35% | >40% |
| **Agent response time** | <3 seconds | <2 seconds | <2 seconds |
