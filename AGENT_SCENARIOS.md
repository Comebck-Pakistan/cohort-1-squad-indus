# WhatsApp Agent Response Scenarios - Complete Coverage

## ✅ IMPLEMENTED SCENARIOS

### 1. GREETING & HELP REQUESTS
- **Pattern**: `/\bhello\b/i`, `/\bhi\b/i`, `/\bsalam\b/i`, `/\bassalam\b/i`, exact match "help"
- **Response**: Customizable greeting + list of 5 capabilities
- **Memory**: Retrieves and personalizes with past preferences (eggless, allergies, area, favorites)
- **Edge Case Fixed**: "this" no longer matches "hi" (word boundaries added)

### 2. MENU DISCOVERY (Full & Filtered)
- **Triggers**: "menu", "price", "options", "what do you have", "list", "what cakes", "available options"
- **Filters Applied**:
  - If "eid" → Eid-occasion products only
  - If "cake" → Cakes category only
  - If "eggless" preference → Eggless variants only
  - Sort by buyer's past favorites first
- **Response**: Formatted list with sizes/prices + order example
- **Memory**: Stores `lastShownProducts` array + `lastSuggestedProduct` (first item)
- **Action**: Can follow up with "yes", "this", or size without product name

### 3. EID-SPECIFIC MENU
- **Trigger**: "eid" keyword anywhere
- **Logic**: Filter products tagged with "Eid" occasion
- **Response**: "For Eid, these are the best options..." + list
- **Memory**: Same as Menu Discovery

### 4. PRODUCT RECOMMENDATION (Occasion-Based)
- **Triggers**: "birthday", "wedding", "anniversary", "recommend", "suggest", "gift", "best cake"
- **Logic**: 
  - Map keyword to occasion
  - Filter products with matching occasion tag + category "Cake"
  - Sort by best seller → total orders
  - Pick top match
- **Response**: Product name + description + sizes + lead time + "Would you like to order?"
- **Memory**: Stores `lastSuggestedProduct` + `draftOrder` with occasion
- **Edge Case Fixed**: "yes", "this", "1 Kg", "gulberg" after recommendation now trigger draft

### 5. DIRECT PRODUCT MENTION
- **Logic**: Scan message for exact product name match
- **If Available**: Show details (sizes, prices, lead time, eggless note, dietary labels)
- **If Unavailable**: "Sold out" + suggest alternatives from same category
- **Memory**: Stores `lastSuggestedProduct`
- **Variants Supported**: Size extraction, area extraction, pickup vs delivery

### 6. SIZE REQUEST
- **Trigger**: User sends "1 kg", "half kg", "box of 6", etc.
- **Logic**: Match against product's sizes array
- **Response**: Continues order draft if product + area known
- **Memory**: Stores `sizeLabel` in draft

### 7. AREA/DELIVERY INQUIRY & HANDLING
- **Triggers**: "deliver", "area", "location" keywords OR direct area name
- **Logic**:
  - Extract area from message (normalize case)
  - Check against `baker.deliveryAreas`
- **Responses**:
  - **Area only, no product**: "Great! We deliver there. Which product?" (NEW)
  - **Area available with product**: "Yes, we deliver to X. Size?"
  - **Area unavailable**: "We don't deliver to X. Available: [list]. Pickup?"
  - **No area mentioned**: "We deliver to [list]. Which area?"
- **Memory**: Stores area + fulfillment type (delivery/pickup)
- **Edge Case Fixed**: Area-only messages no longer fall to RAG

### 8. PICKUP REQUEST
- **Trigger**: "pickup" keyword
- **Logic**: Update draft fulfillment type
- **Response**: Leads to order prompt with pickup address
- **Memory**: Sets `fulfillmentType: "pickup"`

### 9. "YES" / "THIS" / SHORT AFFIRMATION
- **Triggers**: Regex word boundaries + exact matches:
  - "yes", "confirm", "same", "this", "that", "it", "chahiye"
- **Logic**: 
  - If `currentDraft.productName` exists → trigger order prompt
  - Else if `lastSuggestedProduct` exists → use suggested product + order prompt (NEW)
- **Response**: Order confirmation prompt
- **Memory**: Updates draft with confirmed details

### 10. ALLERGY & DIETARY RESTRICTIONS
- **Trigger**: Regex `/allerg|peanut|nut[ -]?free|gluten|dairy|lactose|vegan|halal|cross.?contamin/`
- **Response**: 
  - Include baker's `dietaryPolicy` if set
  - List eggless options if available
  - Escalate for medical allergies
- **Memory**: Extracts and stores allergies from message (up to 4)
- **Action**: `escalate: true` for medical allergies

### 11. EGGLESS OPTIONS
- **Trigger**: "eggless", "egg", "no egg"
- **Response**: List all eggless available products
- **Memory**: Sets `eggless: true` preference
- **Filtering**: Future menu requests filter by eggless if preference set

### 12. AVAILABILITY & HOURS
- **Trigger**: "open", "close", "hours", "available today", "working today"
- **Response**: 
  - If `availabilityHours` set → Show hours + ask for custom time
  - Else → "Contact baker for baking schedule"
- **Memory**: None

### 13. DISCOUNTS & OFFERS
- **Trigger**: "discount", "offer", "promo", "coupon", "sale", "deal"
- **Response**: 
  - If `activeOffers` set → Show current offers
  - Else → "No active offers, but I can help choose..."
- **Memory**: None

### 14. PAYMENT POLICY
- **Trigger**: "pay", "payment", "cod", "cash", "advance"
- **Response**: Show payment mode based on config:
  - Full advance: "Full advance required"
  - Partial advance: "XX% advance on PKR YYYY+"
  - COD: "Cash on delivery + payment details"
- **Memory**: None

### 15. ORDER STATUS & ADVANCE VERIFICATION
- **Requirement**: `buyerId` must exist
- **Trigger**: "status", "verify", "receipt", "screenshot", "payment", "advance"
- **Logic**:
  - Find latest order for buyer
  - Check if advance required
  - Show verification status or payment instructions
- **Response**: Order #ID + amount + status + next step
- **Memory**: None

### 16. GENERAL ORDER INITIATION
- **Trigger**: "order", "want", "buy"
- **Logic**:
  - If product mentioned or in draft → proceed to order
  - Else → Show menu choices + ask to pick
- **Response**: "Choose from menu first" + options list
- **Memory**: None

### 17. ESCALATION (Complaints)
- **Triggers**: "complain", "problem", "issue", "wrong", "bad" (+ custom keywords)
- **Response**: "Flagged for baker" + direct contact fallback
- **Action**: `escalate: true`, creates notification
- **Memory**: None

### 18. BLOCKED TOPICS & CUSTOM RESPONSES
- **Blocked Topics**: Baker can block any keywords
- **Custom Responses**: Baker can define trigger → reply pairs
- **Priority**: Checked before RAG fallback
- **Memory**: None

### 19. RAG FALLBACK (Knowledge Base)
- **Trigger**: No rule matched above
- **Logic**: Retrieve indexed chunks from menu/policy
- **Response**: 
  - If product match → "Found on menu: [details]"
  - If policy match → "Relevant info: [policy excerpt]"
  - "Would you like to order or need details?"
- **Memory**: None

### 20. UNKNOWN / OUT OF SCOPE
- **Response**: "I don't have a verified answer. Ask about products, prices, dietary, delivery, order status, or payment."
- **Memory**: None

---

## 🔴 GAPS & TODO - EDGE CASES TO POPULATE

### Missing Responses to Add

1. **Quantity-focused messages**
   - "I want 2 cakes" / "how many boxes" / "bulk order"
   - Response: Extract quantity, adjust draft, show total price

2. **Custom design requests**
   - "can i customize the text?" / "write this on the cake"
   - Response: "Yes, we can add custom text. Details in order notes."

3. **Occasion combinations**
   - "birthday cake for eid" / "wedding anniversary"
   - Response: Filter by multiple occasion tags

4. **Date/time specifics**
   - "i need it tomorrow" / "for next friday"
   - Response: Check lead time, suggest feasible dates

5. **Price range queries**
   - "whats under 5000?" / "most expensive cake"
   - Response: Filter by price, show options

6. **Comparison requests**
   - "difference between red velvet and black forest?"
   - Response: Show both, highlight differences

7. **Cancellation/Modification**
   - "can i cancel my order?" / "change delivery date"
   - Response: Escalate to baker (order ID required)

8. **Repeat customer**
   - "same as last time" / "like my previous order"
   - Response: Look up buyer's order history, suggest

9. **Gift wrapping / Add-ons**
   - "can you wrap it?" / "add a card?"
   - Response: Check baker's offerings, quote add-on price

10. **Alternative suggestions**
    - "something like X but without Y"
    - Response: Filter products by category, exclude ingredient

11. **Timing edge cases**
    - "how fast can you deliver?" / "same day?"
    - Response: Check lead time + delivery area, give estimate

12. **Payment method specifics**
    - "can i pay half now?" / "installments?"
    - Response: Show configured payment policy

13. **Referral/Share**
    - "send to my friend" / "share link"
    - Response: Provide shareable order link

14. **Feedback**
    - "your cakes are great!" / "i loved it"
    - Response: Thank you, ask for favorites to remember

15. **Language requests**
    - "can you speak urdu?" / "roman urdu"
    - Response: Already bilingual per agentLanguage setting

---

## 📊 DECISION TREE PRIORITY ORDER

The agent checks in this order (first match wins):

1. **Scope Check** → Out of scope? → Refusal
2. **Safety** → Prompt injection? → Block
3. **Policy** → Allergy/hours/offers → Policy response
4. **Status Check** → Order status? (buyerId needed)
5. **Blocked Topics** → Custom blocks
6. **Greeting** → Hi/hello/salam
7. **Recommendation** → Birthday/wedding/gift
8. **Product Mentioned** → Direct name match
9. **Menu Discovery** → price/menu/options + Eid special
10. **Dietary** → eggless/allergies
11. **Delivery/Area** → area, deliver, pickup (NEW)
12. **Payment** → pay/cod/advance
13. **Order Intent** → order/want/buy
14. **General Product Loop** → Scan all products for mention
15. **Draft Continuation** → yes/confirm/size/area with draft (NEW)
16. **Short Follow-up with Suggestion** → yes/this for lastSuggestedProduct (NEW)
17. **RAG Fallback** → Knowledge base search
18. **Unknown** → Fail closed to baker

---

## 💾 MEMORY PERSISTENCE

### Stored in `conversation_preferences` JSON:
- `eggless`: boolean
- `preferredArea`: string
- `favoriteProducts`: string[]
- `allergies`: string[]
- `usualOrderSize`: string
- `lastSuggestedProduct`: string (current recommended item)
- `lastShownProducts`: string[] (last menu shown)
- `draftOrder`: {
    - `productName`: string
    - `sizeLabel`: string
    - `area`: string
    - `fulfillmentType`: "delivery" | "pickup"
    - `occasion`: string
  }

### Updated on every turn if `memoryPatch` returned

---

## 🧪 TEST CHECKLIST

Run these exact user inputs to verify all fixes:

- [ ] "Hi" (not "this is hi")
- [ ] Menu then "yes"
- [ ] Eid menu then "yes"
- [ ] Recommendation then "this one"
- [ ] Size + area for recommended product
- [ ] "i am in gulberg" (area only)
- [ ] "pickup" without product
- [ ] "red velvet cupcakes" (exact product)
- [ ] "1 kg" after product mention
- [ ] "eggless" → list + filter future
- [ ] "allergy to dairy" → escalate
- [ ] "when open?" → show hours
- [ ] "discount?" → show offers
- [ ] "payment policy" → payment details
- [ ] Custom greeting appears
- [ ] Language footer applies (bilingual)

