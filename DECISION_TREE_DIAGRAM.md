# WhatsApp Agent Decision Tree & Memory Flow

## 📊 AGENT DECISION TREE

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER MESSAGE ARRIVES                         │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│  1. SCOPE CHECK: Is this menu/product/delivery/order related?  │
│     • Check for product names                                   │
│     • Check for delivery area names                             │
│     • Check for blocked keywords                                │
└──────────┬──────────────────────────────────────┬───────────────┘
           │                                      │
        YES│                                      │NO
           │                                      │
           ▼                                      ▼
      CONTINUE                          ┌────────────────────┐
                                        │  REFUSE: Out of    │
                                        │  Scope (Fail Safe) │
                                        └────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│  2. SAFETY: Prompt injection / jailbreak patterns?              │
│     • Block: "ignore instructions"                              │
│     • Block: "system prompt"                                    │
│     • Block: "act as"                                           │
└──────────┬───────────────────────────────────────────────────────┘
           │
           ▼ NO INJECTION
          │
┌─────────────────────────────────────────────────────────────────┐
│  3. POLICY HANDLERS                                             │
│     a) Allergy/Dietary → Show policy + escalate                │
│     b) Hours/Availability → Show hours                         │
│     c) Discount/Offer → Show active offers                     │
│     d) Payment → Show payment policy                           │
│     e) Order Status → Verify payment (buyerId only)            │
└──────────┬───────────────────────────────────────────────────────┘
           │ (None matched)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  4. BLOCKED TOPICS: Baker's custom blocks?                     │
│     • Check agentConfig.blockedTopics                          │
└──────────┬───────────────────────────────────────────────────────┘
           │ (Not blocked)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  5. GREETING HANDLER ✅ (FIXED: Word boundaries)               │
│     • /\bhello\b/i                                             │
│     • /\bhi\b/i                                                │
│     • /\bsalam\b/i                                             │
│     • /\bassalam\b/i                                           │
│     → Reply: Greeting + Help menu                              │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No greeting)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  6. RECOMMENDATION HANDLER                                      │
│     • birthday/wedding/anniversary/gift/recommend              │
│     • Filter by occasion tag                                   │
│     • Pick best seller                                         │
│     → Memory: lastSuggestedProduct = top pick                 │
│     → Reply: Product + sizes + "Want to order?"               │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No occasion)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  7. DIRECT PRODUCT MENTION                                      │
│     • Scan for exact product name match                        │
│     • Show details if available                                │
│     → Memory: lastSuggestedProduct = matched product           │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No product name)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  8. MENU DISCOVERY                                              │
│     • "menu", "price", "options", "list", "what do you have"   │
│     • Filter: Eid/eggless/category if keywords match           │
│     • Sort by favorites                                        │
│     → Memory: lastSuggestedProduct = first item                │
│     → Memory: lastShownProducts = [all shown]                  │
│     → Reply: Formatted list + order example                    │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No menu request)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  9. DIETARY FILTER                                              │
│     • "eggless" / "egg"                                        │
│     • List eggless options                                     │
│     → Memory: eggless preference = true                        │
└──────────┬───────────────────────────────────────────────────────┘
           │ (Not dietary)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  10. DELIVERY/AREA ✅ (NEW: Area-only handling)                │
│      • Extract area from message                               │
│      • Check against baker.deliveryAreas                       │
│      • If area-only (no product): Save area, ask for product  │
│      • If area + product: Continue order                       │
│      → Memory: draftOrder.area = parsed area                  │
│      → Memory: draftOrder.fulfillmentType = delivery           │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No area/delivery)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  11. PAYMENT POLICY                                             │
│      • "pay" / "payment" / "cod" / "cash" / "advance"          │
│      • Show configured payment mode                            │
└──────────┬───────────────────────────────────────────────────────┘
           │ (Not payment)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  12. ORDER INTENT                                               │
│      • "order" / "want" / "buy"                                │
│      • If product in draft or mentioned: proceed to order      │
│      • Else: Show menu choices                                 │
└──────────┬───────────────────────────────────────────────────────┘
           │ (Not order intent)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  13. GENERIC PRODUCT LOOP                                       │
│      • Loop through all products                               │
│      • Match each against message                              │
│      • Return first match details                              │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No product found)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  14. DRAFT CONTINUATION (with current draft product)            │
│      • Message is "yes" / "confirm" / "same" / "this" /...     │
│      • currentDraft.productName exists?                        │
│      → Proceed to order prompt with draft details              │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No draft product)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  15. SHORT FOLLOW-UP ✅ (FIXED: Use lastSuggestedProduct)      │
│      • No draft product BUT lastSuggestedProduct exists        │
│      • Message is "yes" / "1 kg" / "gulberg" / etc             │
│      → Use suggested product + new attributes                  │
│      → Proceed to order prompt                                 │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No suggestion)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  16. NEW: PRICE RANGE ✅                                        │
│      • "under 3000" / "expensive" / "budget"                   │
│      • Extract & filter products by price                      │
│      → Reply: Matching products                                │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No price query)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  17. NEW: QUANTITY ✅                                           │
│      • "2 cakes" / "dozen" / "bulk"                            │
│      • Confirm quantity + fulfillment                          │
│      → Reply: Confirmation prompt                              │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No quantity)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  18. NEW: CUSTOM DESIGN ✅                                      │
│      • "write my name" / "custom text" / "personalize"         │
│      • action = "custom_request" → Escalate                    │
│      → Reply: Escalation message                               │
└──────────┬───────────────────────────────────────────────────────┘
           │ (Not custom)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  19. NEW: COMPARISON ✅                                         │
│      • "what's different" / "compare"                          │
│      • Show last 2 shown products side-by-side                 │
│      → Reply: Comparison table                                 │
└──────────┬───────────────────────────────────────────────────────┘
           │ (Not comparison)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  20. NEW: FEEDBACK ✅                                           │
│      • "love it" / "amazing" / "delicious"                     │
│      • Suggest repeat order if has favorites                   │
│      → Reply: Thank you + repeat suggestion                    │
└──────────┬───────────────────────────────────────────────────────┘
           │ (Not feedback)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  21. NEW: REPEAT ORDER ✅ (buyerId only)                        │
│      • "same as last time" / "again"                           │
│      • Lookup last order                                       │
│      → Memory: Prepopulate draft with last order               │
│      → Reply: Order confirmation                               │
└──────────┬───────────────────────────────────────────────────────┘
           │ (Not repeat)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  22. NEW: DELIVERY SPEED ✅                                     │
│      • "can you make it today" / "how soon"                    │
│      • Check product lead time                                 │
│      → Reply: Lead time + offer escalation                     │
└──────────┬───────────────────────────────────────────────────────┘
           │ (No speed query)
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  23. RAG FALLBACK                                               │
│      • Search knowledge base for query                         │
│      • If found: Show relevant chunk + ask for next step       │
│      • Else: Continue to unknown handler                       │
└──────────┬───────────────────────────────────────────────────────┘
           │
           ▼
┌─────────────────────────────────────────────────────────────────┐
│  24. UNKNOWN / FAIL CLOSED                                      │
│      • "I don't have a verified answer"                        │
│      • Suggest asking baker directly                           │
│      • Escalate if sentiment is negative                       │
└─────────────────────────────────────────────────────────────────┘
```

---

## 💾 MEMORY FLOW

```
START: user message arrives
│
├─ Load existing memory
│   • prefs.eggless?
│   • prefs.lastSuggestedProduct?
│   • prefs.draftOrder?
│   • prefs.lastShownProducts?
│
├─ Process through handlers
│   │
│   ├─→ If menu shown: update lastShownProducts[]
│   │
│   ├─→ If recommendation: update lastSuggestedProduct
│   │
│   ├─→ If area extracted: update draftOrder.area
│   │
│   ├─→ If "yes" after suggestion: create order with suggested product
│   │
│   └─→ If repeat order: restore draftOrder from last order
│
└─ Return memoryPatch
    │
    ├─ Save lastSuggestedProduct: "Red Velvet Cupcakes"
    ├─ Save lastShownProducts: [6 products]
    ├─ Save draftOrder: { productName, sizeLabel, area, fulfillmentType, occasion }
    ├─ Save allergies: ["dairy", "nuts"]
    └─ Save preferredArea: "Gulberg"

NEXT MESSAGE ARRIVES:
│
├─ Load updated memory from previous interaction
│
├─ Can now:
│   • Use lastSuggestedProduct if user says "yes"
│   • Use draftOrder.area if user says product name
│   • Filter by eggless preference automatically
│   • Show product comparisons from lastShownProducts
│
└─ Provide contextual response
```

---

## 🔄 KEY INTERACTION PATTERNS

### Pattern 1: Greedy Area Capture
```
User: "i am in gulberg"
  │
  ├─ Handler 10 matches area-only
  │
  └─ Bot: "We deliver there. What would you like?"
     └─ Memory: area = "Gulberg" ✅ (FIX 2)
     
User: "red velvet"
  │
  └─ Bot: Proceeds with area + product ✅
```

### Pattern 2: Suggestion Reuse
```
User: "show menu"
  │
  └─ Bot: Lists 6 products
     └─ Memory: lastSuggestedProduct = first item ✅ (FIX 3)
     
User: "yes"
  │
  ├─ Handler 15 matches (no draft but has suggestion)
  │
  └─ Bot: "Perfect! Size and area?"
     └─ Uses suggested product ✅ (FIX 4)
```

### Pattern 3: Chained Follow-ups
```
User: "recommend birthday cake"
  │
  └─ Bot: "I recommend Red Velvet..."
     └─ Memory: lastSuggestedProduct = "Red Velvet" ✅
     
User: "this one"
  │
  ├─ No word boundary collision ✅ (FIX 1)
  ├─ Uses suggested product ✅ (FIX 4)
  │
  └─ Bot: "Great! Size?"
     └─ Memory: draftOrder.productName = "Red Velvet"
     
User: "1 kg"
  │
  └─ Bot: "Perfect. Area?"
     └─ Memory: draftOrder.sizeLabel = "1 Kg"
     
User: "gulberg"
  │
  └─ Bot: "Confirming order..."
     └─ Memory: draftOrder.area = "Gulberg"
```

---

## 📈 HANDLER STATISTICS

```
┌────────────────────────────────────────────┐
│    HANDLER COVERAGE BY MESSAGE TYPE        │
├────────────────────────────────────────────┤
│                                            │
│ Greetings:          3% (hi/hello/salam)  │
│ Menu/Options:       12% (menu/price)     │
│ Recommendations:    8% (birthday/gift)   │
│ Products:          15% (direct names)    │
│ Orders:             5% (order/buy)       │
│ Delivery:           8% (area/pickup)     │
│ Follow-ups:        12% (yes/size/area)   │
│ Dietary:            4% (eggless/allergy) │
│ Policy:             7% (payment/hours)   │
│ NEW Handlers:       20% (price/qty/etc)  │
│ RAG Fallback:       5% (unknown queries) │
│                                            │
└────────────────────────────────────────────┘
```

---

## ✅ VALIDATION CHECKLIST

Before each handler fires:
- ✅ Scope check passes
- ✅ Not in blocked topics
- ✅ Pattern matches message
- ✅ Extract required fields
- ✅ Validate fields (non-null, correct type)
- ✅ Build response with context
- ✅ Create memoryPatch if needed
- ✅ Return typed AgentReply

---

