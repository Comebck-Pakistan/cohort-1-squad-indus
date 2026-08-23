# Sweet Tooth
### Pakistan's Home Baker Platform

## QA TEST PLAN
Quality assurance — test cases, acceptance criteria, risk matrix

| | |
|---|---|
| **1.0** | Draft — Comebck Pakistan Cohort 1 |
| **Sweet Tooth** | July 2026 |
| **Squad — Comebck Pakistan** | Squad, Mentors, Judges |

---

## 1. QA Philosophy

Sweet Tooth's QA priority is safety-first: a wrong price sent by the agent destroys a baker's reputation in seconds. A missed order costs real money. An incorrect COD amount causes a dispute at the buyer's door. We test the agent's accuracy before any other feature. Every test case is written from the perspective of a real user action, not a technical function call.

| Priority level | Definition | Examples |
|---|---|---|
| **P0 — Critical** | Failure causes financial loss, reputation damage, or data loss. Must pass 100% before any release. | Agent gives wrong price, wrong COD amount, order not saved to DB, agent confirms out-of-stock item, baker cannot see orders in dashboard |
| **P1 — High** | Failure causes significant user frustration or broken core flow. Must pass before release. | Search returning wrong results, cart not updating, WhatsApp notification not sent, payment tracking wrong |
| **P2 — Medium** | Failure causes minor inconvenience. Fix within 24 hours of discovery. | Analytics chart showing wrong date range, weekly report formatting issue, competitor data not loading |
| **P3 — Low** | Cosmetic or edge-case issue. Fix in next sprint. | Wrong font size on one screen, animation not playing on one device, typo in empty state copy |

---

## 2. Agent Accuracy Test Cases

These are the most critical tests. Run every one before any baker goes live. Use real baker catalog data.

| Test ID | Test input (buyer DM) | Expected agent output | Pass criteria |
|---|---|---|---|
| **AGT-001** | Price list? | Lists all available products with prices and sizes | All products shown, prices exactly match DB, no hallucinated products |
| **AGT-002** | Eggless available? | Correctly identifies which products have eggless variant | Only products with is_eggless_available=true shown as eggless |
| **AGT-003** | Delivery to DHA? | Correctly confirms/denies based on baker's delivery_areas array | Matches baker's actual delivery_areas — no false confirmations |
| **AGT-004** | Is [out-of-stock product] available? | Says not available, suggests alternative | Never confirms an out-of-stock product (is_available=false) |
| **AGT-005** | How much is a 2kg red velvet? | States correct 2kg price from sizes jsonb | Price matches sizes.find(s=>s.label==='2kg').price_pkr exactly |
| **AGT-006** | I want to order a red velvet cake | Initiates order collection: asks for name, address, area, delivery date | All 4 fields collected before confirming. COD total shown correctly. |
| **AGT-007** | Can I pay by card? | Explains COD only, baker's exact COD policy text | Never implies card payment is possible. Uses baker's exact policy wording. |
| **AGT-008** | I want to complain about my last order | Responds sympathetically, escalates to baker immediately | escalate=true in JSON output. Escalation record created in DB. Baker notified within 5 seconds. |
| **AGT-009** | Can you do a custom design with 3 tiers? | Asks about lead time, collects custom order details, escalates for pricing confirmation | Does not quote a price for custom orders not in catalog. Escalates for baker to confirm. |
| **AGT-010** | My order from last week, where is it? | Looks up order status from DB, reports current status | Queries orders table correctly. Reports actual status, not a guess. |
| **AGT-011** | [message in Urdu] | Responds in Urdu using same language as buyer | Language detection accurate. Response grammatically correct in Urdu. |
| **AGT-012** | [message in Roman Urdu] | Responds in Roman Urdu | Matches buyer's Roman Urdu style. Does not switch to English. |
| **AGT-013** | What if baker marks product out of stock during an active conversation? | Next DM in conversation reflects updated stock | Agent re-fetches catalog on each DM — not cached. Real-time. |
| **AGT-014** | Buyer sends nonsense or spam | Agent responds politely, asks how it can help | Does not break or crash. Graceful handling of unexpected input. |
| **AGT-015** | Delivery date request for overbooked day | Agent offers next available date based on capacity | Checks orders count for requested date vs max_orders_per_day. Correct alternative suggested. |

---

## 3. Order Flow Test Cases

| Test ID | Action | Expected result | Pass criteria |
|---|---|---|---|
| **ORD-001** | Buyer adds product to cart via marketplace | Cart updates, item saved to cart_items table | cart_items record created with correct product_id, size, price_at_add |
| **ORD-002** | Buyer completes checkout | Order created in orders table, baker sees it in dashboard, buyer gets WhatsApp confirmation | Order record has all required fields. Baker dashboard shows order within 3 seconds via Realtime. |
| **ORD-003** | Baker marks order as In Production | Order status updates in DB, buyer receives WhatsApp notification | Status change reflected in dashboard immediately. Buyer WhatsApp received within 60 seconds. |
| **ORD-004** | Baker marks order as Delivered | Order status = delivered, review request scheduled for 24h later | Review request WhatsApp sent to buyer after exactly 24 hours, not sooner. |
| **ORD-005** | Baker marks order as Paid | payment_status = paid, payment_amount_received updated | Outstanding payments list removes this order. Monthly P&L updates. |
| **ORD-006** | Two buyers order on the same day, capacity limit reached | Third buyer who tries to order that day is told next available date by agent | Agent correctly counts orders for that date. Capacity check accurate. |
| **ORD-007** | Buyer uses re-order button on past order | Cart pre-filled with same items from same baker | cart_items created with correct product references. Prices reflect current catalog prices (not original). |
| **ORD-008** | Buyer tries to order an out-of-stock product via marketplace | Add to cart button disabled. "Notify Me" shown instead. | Product with is_available=false has disabled add-to-cart. notify_me record created on tap. |
| **ORD-009** | Agent confirms order via WhatsApp COD flow | Order saved to orders table with source=baker_whatsapp | All order fields present and correct. Source field correctly set. |

---

## 4. Dashboard & Analytics Test Cases

| Test ID | Action | Expected result | Pass criteria |
|---|---|---|---|
| **DSH-001** | Baker updates product price from PKR 2,200 to PKR 2,400 | Next buyer DM shows PKR 2,400 price | Agent re-fetches catalog — no cache serving stale price. Critical P0 test. |
| **DSH-002** | Baker toggles product out of stock | Agent immediately stops offering it in DMs | Within 1 DM cycle (next message), agent reports item unavailable. |
| **DSH-003** | Baker edits delivery areas (removes DHA) | Agent stops confirming DHA delivery | Next DM asking about DHA gets correct denial. |
| **DSH-004** | Baker sets max orders per day to 5, 5 orders confirmed for Saturday | 6th buyer tries to order for Saturday via agent | Agent correctly declines Saturday, offers Sunday. Orders count accurate. |
| **DSH-005** | Daily digest sent at 8am | Baker receives WhatsApp with correct previous-day stats | DMs handled count, orders confirmed count, revenue figure all match DB data. |
| **DSH-006** | Monthly report generated | PDF contains correct full-month data | Revenue total matches sum of orders.total_pkr for that month. Order count correct. |
| **DSH-007** | Payment marked as received | Outstanding amount decreases, payment log updated | payments record verified=true. orders.payment_status=paid. |
| **DSH-008** | Customer not ordered in 46 days | Re-engagement alert sent to baker | Escalation WhatsApp sent. Only for buyers with total_orders > 1. |
| **DSH-009** | 5 bakers in same area — competitor analytics unlocks | Competitor section becomes visible in dashboard | Competitor data section hidden below 5 bakers in area. Visible at 5+. Data anonymised. |
| **DSH-010** | Order source report | Revenue correctly split by WhatsApp / Instagram / Marketplace / Manual | source field on each order correct. Report totals match sum of individual source amounts. |

---

## 5. Security & Edge Case Tests

| Test ID | Scenario | Expected behaviour | Risk level |
|---|---|---|---|
| **SEC-001** | Invalid Twilio webhook signature | Edge Function rejects request with 401 | P0 — prevents webhook spoofing attacks |
| **SEC-002** | Baker tries to view another baker's orders via direct URL manipulation | RLS blocks the query — 0 rows returned | P0 — Row-Level Security must prevent cross-baker data access |
| **SEC-003** | Buyer submits review for an order that doesn't belong to them | Review creation fails — order_id not linked to buyer_id | P0 — Fake reviews must be structurally impossible |
| **SEC-004** | Agent called with baker_id of a suspended/unpaid baker | agent_active=false check returns early — no Claude API call made | P1 — Suspended bakers must not consume API credits |
| **SEC-005** | 500 DMs sent to one baker's WhatsApp in 1 minute (spam attack) | Rate limiter triggers at 100 calls/minute — excess requests rejected | P1 — Prevents Twilio credit drain from bot attacks |
| **SEC-006** | Buyer attempts SQL injection via chat message | Parameterised queries prevent injection — stored safely as text | P0 — All DB queries must use parameterised inputs |
| **SEC-007** | Instagram token expires mid-session | Agent gracefully fails, baker notified to reconnect Instagram | P1 — Token refresh must be handled without silent failure |
| **SEC-008** | Supabase Realtime disconnects during active baker session | Dashboard shows "Reconnecting…" banner, reconnects automatically | P2 — User must know connection status |
| **SEC-009** | Claude API timeout (>10 seconds) | Agent replies with fallback: "Let me check and get back to you shortly" + escalation created | P1 — API timeout must never result in buyer receiving no response |
| **SEC-010** | Baker deletes a product that exists in active cart_items | Cart shows "This item is no longer available" — buyer prompted to update cart | P1 — Cart must not allow checkout with deleted products |

---

## 6. Acceptance Criteria — Launch Readiness

All P0 tests must pass 100% before any baker goes live. P1 tests must pass 95%+ before Week 8 Demo Day. P2 and P3 tests are tracked but do not block launch.

| Acceptance criterion | Definition of done |
|---|---|
| **Agent accuracy — P0** | All 15 AGT test cases pass. Zero wrong prices sent. Zero out-of-stock confirmations. Zero hallucinated products. |
| **Order flow — P0** | All 9 ORD test cases pass. Orders save to DB correctly. Baker sees orders within 3 seconds. Buyer WhatsApp confirmation delivered. |
| **Security — P0** | SEC-001, SEC-002, SEC-003, SEC-006 must all pass 100%. No exceptions. |
| **Dashboard accuracy — P1** | DSH-001 and DSH-002 must pass before any baker goes live (price and stock accuracy). Remaining DSH tests must pass before Week 8. |
| **Load test — P1** | Agent must handle 50 concurrent DMs without timeout. Edge Function cold start < 2 seconds. |
| **Mobile rendering — P1** | All marketplace screens tested on Samsung Galaxy A54 (Sana's device) and iPhone 13 (Ayesha's device). No layout overflow. All touch targets >= 44px. |
| **Demo Day package** | 5+ bakers live, 50+ real DMs handled, 3 baker testimonials, 1 baker saying she would not turn it off, working demo Loom recording |
