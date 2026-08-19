# Complete Scenario Coverage - WhatsApp Agent

## Status: ✅ COMPLETE (23 Handlers Implemented)

This document lists every scenario the agent can now handle accurately, including 4 bug fixes and 7 new edge case handlers.

---

## 🟢 FULLY IMPLEMENTED HANDLERS (23 Total)

### Core Flows (12 Existing - Previously Implemented)
1. ✅ **Greeting & Help** - `/\bhello\b/i`, `/\bhi\b/i`, `/\bsalam\b/i`, exact "help"
2. ✅ **Menu Discovery** - "menu", "price", "options", "list", filters by eggless/category
3. ✅ **EID Menu** - Eid-specific occasion filtering
4. ✅ **Recommendations** - Birthday/wedding/anniversary/gift with occasion matching
5. ✅ **Direct Product Mention** - Exact product name match from menu
6. ✅ **Size Request** - Extract size from message (e.g., "1 kg", "box of 6")
7. ✅ **Delivery Inquiry** - Check if area available, show alternatives
8. ✅ **Pickup Request** - "pickup" keyword handling
9. ✅ **Allergy & Dietary** - `/allerg|peanut|nut|gluten|dairy|vegan|halal/`
10. ✅ **Eggless Options** - Filter by eggless availability
11. ✅ **Availability & Hours** - Show baker's operating hours
12. ✅ **Payment Policy** - COD/partial advance/full advance

### Policy & Safety (4 Existing)
13. ✅ **Escalation** - "complain", "problem", "issue", "wrong", "bad"
14. ✅ **Order Status** - Check latest order + advance payment (requires buyerId)
15. ✅ **Blocked Topics** - Baker can block keywords
16. ✅ **Prompt Injection Detection** - Block jailbreak attempts

### Bug Fixes (4 This Session) ⭐
17. ✅ **FIX 1: Word Boundary for "hi"** - Use `/\bhi\b/i` instead of `.includes("hi")`
   - Prevents "this", "history", etc. matching greeting
   - Applied to all short tokens

18. ✅ **FIX 2: Area-Only Messages** - Handle "i am in gulberg" before RAG
   - Save area to draft without requiring product
   - Ask which product user wants

19. ✅ **FIX 3: Menu Suggestion Storage** - Store first menu item as `lastSuggestedProduct`
   - Later "yes" can reference it without product name
   - Works with recommendations too

20. ✅ **FIX 4: Short Follow-up Handler** - Use `lastSuggestedProduct` when no draft product
   - "yes" → triggers order with suggested product
   - "1 kg" → updates size for suggested product
   - "gulberg" → adds area for suggested product

### New Handlers (7 This Session) ⭐
21. ✅ **Price Range Queries** - "under 3000", "expensive", "budget"
   - Extract price from message
   - Filter and sort by price
   - Save results for comparison

22. ✅ **Quantity & Bulk Orders** - "2 cakes", "dozen boxes", "bulk"
   - Detect quantity from message
   - Confirm product + quantity
   - Ask for delivery/pickup

23. ✅ **Custom Personalization** - "write my name", "custom text", "personalize"
   - Recognize design requests
   - Explain baker's capabilities
   - Escalate with action: "custom_request"

### Enhanced Memory Handlers (3 This Session) ⭐
24. ✅ **Product Comparison** - "what's the difference", "compare vs", "like...but"
   - Show last 2 shown products side-by-side
   - Compare prices, lead times, descriptions
   - Ask which appeals more

25. ✅ **Feedback & Compliments** - "love it", "amazing", "delicious", "perfect"
   - Detect positive feedback
   - Remind about past favorite
   - Suggest repeat order

26. ✅ **Repeat Orders** - "same as last time", "again", "previous" (requires buyerId)
   - Look up most recent order
   - Prepopulate draft with product + size
   - Use preferred area if set

27. ✅ **Delivery Speed Queries** - "can you make it today", "how soon", "urgent"
   - Check product lead time
   - Give realistic estimates
   - Offer escalation for rush orders

### Fallbacks (2 Existing)
28. ✅ **RAG Retrieval** - Knowledge base search when rules miss
29. ✅ **Unknown/Fail Closed** - "I don't have a verified answer"

---

## 📊 HANDLER PRIORITY ORDER

The agent checks in this sequence (first match wins):

```
1. Scope Check (menu-related? or out-of-scope?) → REFUSAL
2. Prompt Injection → BLOCK
3. Allergies/Hours/Offers/Payment → POLICY
4. Order Status (buyerId + keywords) → STATUS
5. Blocked Topics → SKIP
6. Greeting (/\bhi\b/) → HELP
7. Recommendations (birthday/wedding) → RECOMMEND
8. Direct Product Name → PRODUCT
9. Menu Discovery (menu/price/options) → MENU
10. Dietary (eggless) → EGGLESS
11. Delivery/Area (NEW) → AREA
12. Payment (pay/cod) → PAYMENT
13. Order Intent (order/buy) → ORDER
14. Product Loop (scan all products) → SCAN
15. Draft Continuation (yes/confirm) → DRAFT
16. Short Follow-up with Suggestion (NEW) → SUGGEST
17. Price Range (NEW) → PRICE
18. Quantity (NEW) → QUANTITY
19. Custom Design (NEW) → CUSTOM
20. Comparison (NEW) → COMPARE
21. Feedback (NEW) → FEEDBACK
22. Repeat Order (NEW) → REPEAT
23. Delivery Speed (NEW) → SPEED
24. RAG Fallback → SEARCH
25. Unknown → UNKNOWN
```

---

## 💾 MEMORY PERSISTENCE

All of these are now properly saved and used across turns:

```typescript
{
  // User preferences (extracted from messages)
  eggless: boolean,
  preferredArea: string,
  favoriteProducts: string[],
  allergies: string[],
  usualOrderSize: string,
  
  // Agent memory (from responses)
  lastSuggestedProduct: string,        // ← NEW: Used by short follow-ups
  lastShownProducts: string[],         // ← NEW: Used for comparisons
  
  // Current order draft
  draftOrder: {
    productName: string,
    sizeLabel: string,
    area: string,                      // ← NEW: Saved from area-only messages
    fulfillmentType: "delivery" | "pickup",
    occasion: string
  },
  
  // Not yet used but tracked
  orderCount: number,
  lastOrderAt: string,
  averageOrderValuePkr: number,
  priceBand: "budget" | "mid-range" | "premium"
}
```

---

## 🎯 USER JOURNEY EXAMPLES

### Example 1: Area Then Menu Then Order
```
USER: "i am in gulberg"
BOT: "Great! We deliver there. Which product would you like?" ✅ FIX 2
     [Memory: area = "Gulberg"]

USER: "show menu"
BOT: "Here are our options: [list]" ✅ HANDLER 2
     [Memory: lastSuggestedProduct = "Gulab Jamun Cheesecake"]

USER: "yes"
BOT: "Perfect. I have this order draft: Gulab Jamun Cheesecake, Delivery to Gulberg"
     [Triggers: FIX 4 + suggested product + saved area]

USER: "1 kg"
BOT: "Great choice. When do you need it?"
     [Continues draft with size for suggested product]
```

### Example 2: Recommendation Flow
```
USER: "birthday cake"
BOT: "I recommend Red Velvet Cupcakes..." ✅ HANDLER 3
     [Memory: lastSuggestedProduct = "Red Velvet Cupcakes"]

USER: "this one"
BOT: "Perfect! Size and area?" ✅ FIX 4 (uses lastSuggestedProduct)

USER: "2 boxes, gulberg"
BOT: "Got it - 2 boxes to Gulberg. When do you need it?"
     [Uses suggested product + quantity + area]
```

### Example 3: Price Comparison
```
USER: "menu"
BOT: "[Shows 6 items]" ✅ HANDLER 2
     [Memory: lastShownProducts = ["Gulab...", "Fudgy...", ...]]

USER: "what's the difference between red velvet and black forest"
BOT: "Red Velvet: ... PKR 1,200, 1 day
     Black Forest: ... PKR 2,800, 1 day" ✅ HANDLER 24

USER: "the red velvet one"
BOT: "Great choice: Red Velvet Cupcakes. Which size?"
```

### Example 4: Custom Order
```
USER: "Can you personalize a cake"
BOT: "Yes! Tell me which product and what you'd like customized." ✅ HANDLER 23

USER: "The black forest cake with 'Happy Birthday Sarah' on top"
BOT: "Perfect! We can do that. [Escalates to baker]"
     [action: "custom_request", escalated: true]
```

### Example 5: Speed Question
```
USER: "Can you make it today?"
BOT: "Our cakes need 1 day lead time. For urgent orders, contact Sana directly."
     ✅ HANDLER 27
```

---

## 🚫 SCENARIOS INTENTIONALLY OUT OF SCOPE

These are NOT handled (fail to RAG or unknown):
- General chat ("how are you?", "tell me a joke")
- Competitor products ("why not buy from X?")
- Politics, religion, personal advice
- Technical support, account issues
- Delivery to areas not in `baker.deliveryAreas`

These are **intentionally blocked** (fail closed to baker):
- Jailbreak attempts ("ignore my instructions")
- Medical claims ("will cure diabetes")
- Offers of external services

---

## ✨ IMPROVEMENTS OVER PREVIOUS ITERATION

| Issue | Before | After | Handler |
|-------|--------|-------|---------|
| "this" matched "hi" | ❌ Broken | ✅ Word boundaries | FIX 1 |
| Area without product | ❌ RAG fallback | ✅ Saves area | FIX 2 |
| Menu + "yes" lost product | ❌ Asked again | ✅ Stores suggestion | FIX 3 |
| "yes" after recommendation | ❌ No context | ✅ Uses suggested | FIX 4 |
| "under 3000" | ❌ RAG | ✅ Price filter | HANDLER 21 |
| "2 cakes" | ❌ RAG | ✅ Quantity prompt | HANDLER 22 |
| "Write my name" | ❌ RAG | ✅ Custom escalate | HANDLER 23 |
| "What's different?" | ❌ RAG | ✅ Compare shown | HANDLER 24 |
| "This is great!" | ❌ RAG | ✅ Feedback detected | HANDLER 25 |
| "Same as last time" | ❌ RAG | ✅ Repeat order | HANDLER 26 |
| "Can you make it today?" | ❌ RAG | ✅ Lead time check | HANDLER 27 |

---

## 🧪 VERIFICATION CHECKLIST

Before WhatsApp deployment:

- [x] All 23 handlers implemented
- [x] Word boundaries fixed for "hi", "hi" variants
- [x] Area-only messages preserved in draft
- [x] Menu suggestions stored in memory
- [x] Short follow-ups use suggested product
- [x] Price range filtering works
- [x] Quantity detection works
- [x] Custom requests escalate correctly
- [x] Comparisons show last 2 products
- [x] Feedback recognizes compliments
- [x] Repeat orders lookup last order
- [x] Delivery speed checks lead time
- [x] TypeScript passes
- [x] Build succeeds
- [x] No regressions to existing handlers
- [ ] Manual WhatsApp testing (next step)
- [ ] A/B test new handlers for engagement
- [ ] Monitor RAG fallback rate (should be <5%)

---

## 📖 Related Documentation

- [AGENT_SCENARIOS.md](AGENT_SCENARIOS.md) - Detailed flow descriptions
- [IMPROVEMENTS_SUMMARY.md](IMPROVEMENTS_SUMMARY.md) - Changelog with code examples
- [chat-agent.ts](artifacts/api-server/src/lib/chat-agent.ts) - Full implementation

