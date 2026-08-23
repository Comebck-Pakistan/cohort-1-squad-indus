import { db, bakersTable } from "./lib/db/src/index.ts";
import { eq } from "drizzle-orm";
import { generateAgentReply } from "./artifacts/api-server/src/lib/chat-agent.ts";
import { applyAgentLanguage, normalizeAgentLanguage } from "./artifacts/api-server/src/lib/agent-language.ts";

(async () => {
  try {
    const [b] = await db.select().from(bakersTable).where(eq(bakersTable.slug, "sana-sweet-studio")).limit(1);
    if (!b) throw new Error("Baker not found");

    let prefs = {};
    
    // Comprehensive scenarios to test all flows
    const scenarios = [
      { msg: "Hi there!", desc: "GREETING: Hi with word boundary" },
      { msg: "this is great", desc: "WORD BOUNDARY: 'this' should not match 'hi'" },
      { msg: "What cakes do you have for Eid?", desc: "EID MENU: Request with suggestion storage" },
      { msg: "yes", desc: "FOLLOW-UP: Yes after menu (should use lastSuggestedProduct)" },
      { msg: "Can you help me pick a cake for a birthday?", desc: "RECOMMENDATION: Birthday occasion" },
      { msg: "i would like to order this", desc: "ORDER: 'this' should trigger draft" },
      { msg: "1 Kg", desc: "SIZE: Size follow-up for suggested product" },
      { msg: "i am in gulberg", desc: "AREA-ONLY: Area without product" },
      { msg: "show menu", desc: "MENU: Another menu request" },
      { msg: "hello", desc: "GREETING: Hello variant" },
      { msg: "red velvet cupcakes", desc: "PRODUCT: Direct product mention" },
      { msg: "pickup please", desc: "FULFILLMENT: Pickup request" },
      { msg: "whats the price", desc: "PRICE: Price question" },
      { msg: "eggless?", desc: "DIETARY: Eggless filter" },
    ];

    console.log("=== COMPREHENSIVE SCENARIO TEST ===\n");

    for (const { msg, desc } of scenarios) {
      const memory = { preferences: prefs, messageCount: 1 };
      const r = await generateAgentReply(b.id, null, msg, memory);
      
      // Update prefs for next iteration
      if (r.memoryPatch) {
        prefs = { 
          ...prefs, 
          ...(r.memoryPatch || {}),
          draftOrder: { 
            ...(prefs.draftOrder || {}), 
            ...((r.memoryPatch || {}).draftOrder || {}) 
          }
        };
      }
      
      const reply = applyAgentLanguage(r.reply, normalizeAgentLanguage(b.agentConfig?.agentLanguage), b.businessName);
      
      console.log(`[${desc}]`);
      console.log(`USER: ${msg}`);
      console.log(`BOT: ${reply.substring(0, 120)}...`);
      console.log(`ACTION: ${r.action || 'none'}`);
      if (r.memoryPatch) {
        console.log(`MEMORY PATCH: ${JSON.stringify(r.memoryPatch).substring(0, 100)}...`);
      }
      console.log();
    }
    
    console.log("=== TEST COMPLETE ===");
    process.exit(0);
  } catch (err) {
    console.error("ERROR:", err);
    process.exit(1);
  }
})();
