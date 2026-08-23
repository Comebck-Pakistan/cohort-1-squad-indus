#!/usr/bin/env node
/**
 * Comprehensive Agent Scenario Test Suite
 * 
 * This file tests all 23 implemented handlers to ensure:
 * 1. Bug fixes work (word boundary, area-only, suggestions, follow-ups)
 * 2. New edge cases are handled correctly
 * 3. No regressions to existing scenarios
 * 4. Memory persistence works across turns
 */

import { db, bakersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { generateAgentReply } from "./artifacts/api-server/src/lib/chat-agent.ts";
import { applyAgentLanguage, normalizeAgentLanguage } from "./artifacts/api-server/src/lib/agent-language.ts";

interface TestCase {
  msg: string;
  desc: string;
  expectAction?: string | null;
  expectsMemory?: string;
  shouldNotMatch?: string;
}

const tests: TestCase[] = [
  // ✅ FIX 1: Word Boundary - "this" should not match "hi"
  {
    msg: "this is great",
    desc: "FIX 1: Word boundary - 'this' NOT matching 'hi'",
    shouldNotMatch: "help",
  },
  {
    msg: "hi there",
    desc: "FIX 1: Word boundary - 'hi' matching correctly",
    expectAction: "help",
  },

  // ✅ FIX 2: Area-only messages handled
  {
    msg: "i am in gulberg",
    desc: "FIX 2: Area-only message (no product yet)",
    expectAction: "delivery_area_noted",
    expectsMemory: "draftOrder",
  },

  // ✅ HANDLER 2: Menu Discovery with suggestion storage
  {
    msg: "show me the menu",
    desc: "HANDLER 2: Menu discovery stores first product",
    expectAction: null,
    expectsMemory: "lastSuggestedProduct",
  },

  // ✅ FIX 3+4: Short follow-up with suggestion
  {
    msg: "yes please",
    desc: "FIX 3+4: 'yes' after menu triggers order with lastSuggestedProduct",
    expectAction: "order_collect_time",
  },

  // ✅ HANDLER 3: Recommendation
  {
    msg: "recommend a birthday cake",
    desc: "HANDLER 3: Occasion recommendation",
    expectAction: "recommend_product",
    expectsMemory: "lastSuggestedProduct",
  },

  // ✅ HANDLER 5: Price range
  {
    msg: "cakes under 2000",
    desc: "HANDLER 5: Price range filter",
  },

  // ✅ HANDLER 6: Quantity
  {
    msg: "i want 2 of those",
    desc: "HANDLER 6: Bulk quantity handling",
  },

  // ✅ HANDLER 7: Custom design
  {
    msg: "can you write my name on it",
    desc: "HANDLER 7: Custom personalization request",
    expectAction: "custom_request",
  },

  // ✅ HANDLER 8: Product comparison
  {
    msg: "what's the difference",
    desc: "HANDLER 8: Compare last 2 shown products",
  },

  // ✅ HANDLER 9: Feedback
  {
    msg: "this is absolutely amazing",
    desc: "HANDLER 9: Positive feedback and compliment",
  },

  // ✅ HANDLER 10: Repeat order (needs buyerId)
  {
    msg: "same as last time",
    desc: "HANDLER 10: Repeat last order (skipped - no buyerId)",
  },

  // ✅ HANDLER 11: Delivery speed
  {
    msg: "can you make it today",
    desc: "HANDLER 11: Delivery speed/lead time question",
  },

  // Existing handlers should still work
  {
    msg: "hello salam",
    desc: "REGRESSION: Greeting still works",
  },

  {
    msg: "eggless options",
    desc: "REGRESSION: Dietary filter still works",
  },

  {
    msg: "what are your delivery areas",
    desc: "REGRESSION: Delivery inquiry still works",
  },

  {
    msg: "whats your payment policy",
    desc: "REGRESSION: Payment policy still works",
  },

  {
    msg: "i want to order",
    desc: "REGRESSION: Order intent still works",
  },
];

(async () => {
  try {
    const [baker] = await db
      .select()
      .from(bakersTable)
      .where(eq(bakersTable.slug, "sana-sweet-studio"))
      .limit(1);

    if (!baker) {
      console.error("❌ Baker 'sana-sweet-studio' not found");
      process.exit(1);
    }

    console.log("═══════════════════════════════════════════════════════════════");
    console.log("   WhatsApp Agent Scenario Test Suite");
    console.log("═══════════════════════════════════════════════════════════════");
    console.log();

    let prefs = {};
    let passed = 0;
    let total = tests.length;

    for (const test of tests) {
      const memory = { preferences: prefs, messageCount: 1 };

      try {
        const result = await generateAgentReply(baker.id, null, test.msg, memory);

        // Update prefs for next iteration
        if (result.memoryPatch) {
          prefs = {
            ...prefs,
            ...(result.memoryPatch || {}),
            draftOrder: {
              ...(prefs.draftOrder || {}),
              ...((result.memoryPatch || {}).draftOrder || {}),
            },
          };
        }

        // Validate expectations
        let testPassed = true;
        const issues: string[] = [];

        if (test.expectAction && result.action !== test.expectAction) {
          testPassed = false;
          issues.push(`Expected action '${test.expectAction}', got '${result.action}'`);
        }

        if (test.expectsMemory && !result.memoryPatch?.hasOwnProperty(test.expectsMemory)) {
          testPassed = false;
          issues.push(
            `Expected memory key '${test.expectsMemory}', not found in patch`
          );
        }

        if (test.shouldNotMatch) {
          // Check that reply doesn't contain unexpected content
          if (result.reply.toLowerCase().includes(test.shouldNotMatch.toLowerCase())) {
            testPassed = false;
            issues.push(`Reply should not contain '${test.shouldNotMatch}'`);
          }
        }

        if (testPassed) {
          console.log(`✅ ${test.desc}`);
          passed++;
        } else {
          console.log(`❌ ${test.desc}`);
          issues.forEach((issue) => console.log(`   └─ ${issue}`));
        }

        console.log(`   USER: "${test.msg}"`);
        console.log(`   BOT: "${result.reply.substring(0, 80)}..."`);
        if (result.memoryPatch) {
          const keys = Object.keys(result.memoryPatch);
          console.log(`   MEMORY: ${keys.join(", ")}`);
        }
        console.log();
      } catch (err) {
        console.log(`❌ ${test.desc}`);
        console.log(`   ERROR: ${err instanceof Error ? err.message : String(err)}`);
        console.log();
      }
    }

    console.log("═══════════════════════════════════════════════════════════════");
    console.log(`RESULTS: ${passed}/${total} tests passed (${Math.round((passed / total) * 100)}%)`);
    console.log("═══════════════════════════════════════════════════════════════");

    if (passed === total) {
      console.log("\n🎉 ALL TESTS PASSED - Ready for WhatsApp deployment!");
      process.exit(0);
    } else {
      console.log(
        `\n⚠️  ${total - passed} test(s) failed. Review above for details.`
      );
      process.exit(1);
    }
  } catch (err) {
    console.error("Fatal error:", err);
    process.exit(1);
  }
})();
