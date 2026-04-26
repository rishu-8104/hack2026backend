/**
 * Integration checks: action rules + cache, chat rules (no cache), LLM path.
 * Run: npm run test:integration
 * Requires: Redis on 127.0.0.1:6379, optional GEMINI_API_KEY in .env for LLM case.
 */
import assert from "node:assert/strict";
import "../redisClient.js";
import { decideResponse } from "../services/decisionEngine.js";
import { parseInteractionKind } from "../services/responseGenerator.js";
import { storeEvent, getMemory } from "../memory/memoryStore.js";

await new Promise((r) => setTimeout(r, 400));

function section(name) {
  console.log("\n—", name, "—");
}

// parseInteractionKind
section("parseInteractionKind");
assert.equal(parseInteractionKind("give_item", ""), "give_item");
assert.equal(parseInteractionKind("HELP", ""), "give_item");
assert.equal(parseInteractionKind("", "Give Item"), "give_item");
assert.equal(parseInteractionKind("hit", ""), "hit");
assert.equal(parseInteractionKind("ATTACK", ""), "hit");
assert.equal(parseInteractionKind("", "hit npc"), "hit");
assert.equal(parseInteractionKind("", "hello"), null);
console.log("ok");

section("action give_item: cache on repeat");
const pid = `test_${Date.now()}`;
const nid = "npc_villager";
const g1 = await decideResponse(pid, nid, [], "", "give_item");
const g2 = await decideResponse(pid, nid, [], "", "give_item");
assert.match(g1, /gift|Thanks|offering|take/i);
assert.equal(g1, g2);
console.log("give_item stable + cached:", g1.slice(0, 50) + "…");

section("action hit: different copy + own cache");
const h1 = await decideResponse(pid, nid, [], "", "hit");
assert.notEqual(h1, g1);
const h2 = await decideResponse(pid, nid, [], "", "hit");
assert.equal(h1, h2);
console.log("hit:", h1.slice(0, 50) + "…");

section("chat rule: no action, greeting");
const chat1 = await decideResponse(pid, nid, [], "hello");
const chat2 = await decideResponse(pid, nid, [], "hello");
assert.ok(chat1.includes("Hello") || chat1.includes("friend") || chat1.includes("seen"));
assert.equal(chat1, chat2); // same text but not from Redis action cache path
console.log("greeting:", chat1);

section("memory-aware actions after HELP event");
const pid2 = `test_help_${Date.now()}`;
storeEvent(pid2, nid, "HELP");
const mem = getMemory(pid2, nid);
const gKind = await decideResponse(pid2, nid, mem, "", "give_item");
const hKind = await decideResponse(pid2, nid, mem, "", "hit");
assert.ok(gKind.includes("kindness") || gKind.includes("offering"));
assert.ok(hKind.includes("trusted") || hKind.includes("blows") || hKind.includes("strikes"));
assert.notEqual(gKind, hKind);
console.log("give (kind memory):", gKind.slice(0, 60));
console.log("hit (kind memory):", hKind.slice(0, 60));

section("LLM path (needs valid GEMINI_API_KEY in .env)");
const lore = await decideResponse(pid, nid, [], "Tell me about the ruined mill east of here.");
if (lore === "Something feels off...") {
  console.log("skip LLM assertion (no / invalid API key)");
} else {
  assert.ok(lore.length > 5);
  console.log("LLM / fallback line:", lore.slice(0, 80));
}

console.log("\n✅ All integration checks passed.\n");
process.exit(0);
