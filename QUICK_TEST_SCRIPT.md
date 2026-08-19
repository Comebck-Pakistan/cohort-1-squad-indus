# Quick Test Script - Copy & Paste to WhatsApp Test Account

## Setup
1. Get test WhatsApp number for Sana's Sweet Studio (bakerId=1, slug=sana-sweet-studio)
2. Start the API server
3. Copy each message below and send to the test account
4. Verify the response matches expected outcome

---

## ✅ TEST 1: Word Boundary Fix
**Issue Fixed**: "this" no longer triggers "hi" greeting

### Test Case 1a: Direct "hi"
```
SEND: "hi there"
EXPECT: Greeting message + help menu
STATUS: ✅ Should show help, not say "Hi there, this..." 
```

### Test Case 1b: "this" should NOT match "hi"
```
SEND: "this is great"
EXPECT: NOT greeting response (should be RAG or default)
STATUS: ✅ Should NOT show greeting
```

### Test Case 1c: "history" should NOT match "hi"
```
SEND: "show me the history"
EXPECT: NOT greeting response
STATUS: ✅ Should NOT show greeting
```

---

## ✅ TEST 2: Area-Only Messages (NEW)
**Issue Fixed**: Area without product no longer falls to RAG

### Test Case 2a: Area-only
```
SEND: "i am in gulberg"
EXPECT: "Great! We deliver there. Now, which product would you like?"
        Memory should have: draftOrder.area = "Gulberg"
STATUS: ✅ Area saved, no RAG fallback
```

### Test Case 2b: Unavailable area
```
SEND: "i am in clifton"
EXPECT: "We don't deliver to Clifton. Available areas: [list]. Pickup?"
STATUS: ✅ Suggests alternatives
```

---

## ✅ TEST 3: Menu Suggestion Storage (NEW)
**Issue Fixed**: First menu item stored for "yes" follow-up

### Test Case 3a: Show menu
```
SEND: "show me the menu"
EXPECT: List of products with order example
        Memory should have: lastSuggestedProduct = "Gulab Jamun Cheesecake" (first in list)
STATUS: ✅ First item stored as suggestion
```

### Test Case 3b: Follow-up with "yes"
```
SEND: "yes"
(AFTER menu shown above)
EXPECT: Order prompt for suggested product
        "Perfect. I have this order draft: Gulab Jamun Cheesecake..."
STATUS: ✅ Uses suggested product without repeating name
```

---

## ✅ TEST 4: Short Follow-ups (NEW)
**Issue Fixed**: "yes", "this", size, area work after recommendation

### Test Case 4a: Birthday recommendation
```
SEND: "recommend a birthday cake"
EXPECT: "I recommend Red Velvet Cupcakes..."
        Memory: lastSuggestedProduct = "Red Velvet Cupcakes"
STATUS: ✅ Product suggested
```

### Test Case 4b: "this one" should work (not matched by "hi")
```
SEND: "this one"
(AFTER recommendation above)
EXPECT: Order prompt for Red Velvet Cupcakes
        "Perfect. I have this order draft: Red Velvet Cupcakes..."
STATUS: ✅ Uses suggested product
```

### Test Case 4c: Size follow-up
```
SEND: "box of 6"
(CONTINUING order from 4b)
EXPECT: "Which area? Or would you prefer pickup?"
        Memory: draftOrder.sizeLabel = "Box of 6"
STATUS: ✅ Size saved in draft
```

### Test Case 4d: Area follow-up
```
SEND: "gulberg"
(CONTINUING order from 4c)
EXPECT: Order confirmation prompt
        Memory: draftOrder.area = "Gulberg"
STATUS: ✅ Area saved, order ready to confirm
```

---

## ✅ TEST 5: Price Range Queries (NEW)
**Handler**: Price range filtering

### Test Case 5a: Cakes under 2000
```
SEND: "cakes under 2000"
EXPECT: List of products under PKR 2000 with prices
        Memory: lastShownProducts updated
STATUS: ✅ Price filter works
```

### Test Case 5b: Budget option
```
SEND: "budget friendly"
EXPECT: Cheapest options listed first
STATUS: ✅ Sorted by price ascending
```

---

## ✅ TEST 6: Quantity Queries (NEW)
**Handler**: Bulk quantity handling

### Test Case 6a: "2 cakes"
```
SEND: "i want 2 black forest cakes"
EXPECT: "Got it — 2 order(s) of Classic Black Forest Cake. 
        How would you like to receive this?"
STATUS: ✅ Quantity detected and confirmed
```

---

## ✅ TEST 7: Custom Design (NEW)
**Handler**: Personalization requests → escalate

### Test Case 7a: Write name
```
SEND: "can you write my name on it"
EXPECT: "Yes! Sana's Sweet Studio can add custom text. 
        Please share the exact text or design details..."
        action = "custom_request" (escalates to baker)
STATUS: ✅ Escalates correctly
```

---

## ✅ TEST 8: Product Comparison (NEW)
**Handler**: Compare last 2 shown products

### Test Case 8a: Show menu first
```
SEND: "show menu"
EXPECT: List of 6 products
        Memory: lastShownProducts = [all 6]
STATUS: ✅ Products stored
```

### Test Case 8b: Compare
```
SEND: "what's the difference between red velvet and black forest"
(AFTER menu shown)
EXPECT: Side-by-side comparison:
        "Red Velvet Cupcakes: ... PKR 1,200... 1 day...
         Black Forest Cake: ... PKR 2,800... 1 day..."
STATUS: ✅ Comparison shows correctly
```

---

## ✅ TEST 9: Feedback & Compliments (NEW)
**Handler**: Positive feedback recognition

### Test Case 9a: Compliment
```
SEND: "your cupcakes are absolutely delicious"
EXPECT: "Thank you! We're glad you enjoyed them! 
        Want to order again?"
STATUS: ✅ Feedback recognized
```

---

## ✅ TEST 10: Repeat Orders (NEW - requires buyerId)
**Handler**: "Same as last time" repetition

### Note: This requires a real buyer with previous orders
```
SEND: "same as last time"
EXPECT: If buyer has order history:
        "Perfect. I have this order draft: [last product]..."
        If no history:
        "I don't have a record of your previous orders yet."
STATUS: ⏳ Skip if no test buyer with order history
```

---

## ✅ TEST 11: Delivery Speed (NEW)
**Handler**: Lead time questions

### Test Case 11a: Today
```
SEND: "can you make it today"
EXPECT: Lead time information
        "Good news! Most items can be ready today or tomorrow."
        OR (if selected product needs > 1 day):
        "Cakes need 1 day lead time. For urgent orders, 
        contact Sana directly."
STATUS: ✅ Lead time handled
```

---

## ✅ REGRESSION TESTS - Ensure Existing Features Still Work

### Test R1: Eid Menu
```
SEND: "eid menu"
EXPECT: Only Eid-tagged products shown
STATUS: ✅ Eid filter works
```

### Test R2: Eggless
```
SEND: "eggless options"
EXPECT: Only eggless-available products shown
STATUS: ✅ Dietary filter works
```

### Test R3: Delivery Areas
```
SEND: "do you deliver to model town"
EXPECT: "Yes, we deliver to Model Town"
STATUS: ✅ Area check works
```

### Test R4: Payment Policy
```
SEND: "whats your payment policy"
EXPECT: Show 50% advance policy
STATUS: ✅ Payment info shown
```

### Test R5: Hours
```
SEND: "when are you open"
EXPECT: "Tue-Sun 11am-8pm"
STATUS: ✅ Hours shown
```

### Test R6: Allergy
```
SEND: "im allergic to dairy"
EXPECT: Escalate with dietary policy
        action = "escalate"
STATUS: ✅ Escalation works
```

---

## 📊 SUCCESS CRITERIA

**All tests pass if**:
- ✅ No errors in logs
- ✅ Responses match expected text
- ✅ Memory persists between turns
- ✅ Area/product/size saved in draft
- ✅ No infinite loops
- ✅ RAG fallback minimal (<5%)
- ✅ No repeated questions
- ✅ Word boundaries work correctly

**Mark as ready for production if**:
- ✅ 15/15 new tests pass
- ✅ 6/6 regression tests pass
- ✅ Zero errors in logs
- ✅ Memory test: send 10 turns, verify all fields persisted

---

## 🐛 If a Test Fails

1. **Check logs** for error messages or exceptions
2. **Verify database**: Is Sana's profile populated?
3. **Restart API**: Clear memory cache
4. **Try again**: Some tests depend on previous message context
5. **Document**: Note the exact user message + expected vs actual response

---

## ⏱️ Estimated Test Time

- ~2 minutes per test (type + wait for response)
- 15 new tests = ~30 minutes
- 6 regression tests = ~12 minutes
- **Total: ~45 minutes** for full validation

---

## 📝 Test Report Template

When submitting results, use this:

```
Date: ____
Tester: ____
Baker: Sana's Sweet Studio (ID: 1)

RESULTS:
✅ Test 1 (Word Boundary): PASS / FAIL
✅ Test 2 (Area-Only): PASS / FAIL
✅ Test 3 (Menu Suggestion): PASS / FAIL
✅ Test 4 (Short Follow-ups): PASS / FAIL
✅ Test 5 (Price Range): PASS / FAIL
✅ Test 6 (Quantity): PASS / FAIL
✅ Test 7 (Custom Design): PASS / FAIL
✅ Test 8 (Comparison): PASS / FAIL
✅ Test 9 (Feedback): PASS / FAIL
✅ Test 10 (Repeat Orders): PASS / FAIL
✅ Test 11 (Delivery Speed): PASS / FAIL
✅ Regression: PASS / FAIL

ISSUES FOUND:
- [list any failures]

NOTES:
- [memory persisted correctly]
- [no errors in logs]
- [response time acceptable]

RECOMMENDATION: APPROVE FOR PRODUCTION / NEEDS FIXES
```

---

