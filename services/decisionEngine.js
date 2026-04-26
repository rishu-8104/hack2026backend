import redis from "../redisClient.js";
import { generateResponse, parseInteractionKind } from "./responseGenerator.js";
import { generateLLMResponse } from "./llmService.js";

// Decide how to respond: action rules (give/hit) may use cache; chat rules and LLM never cache here.
async function decideResponse(playerId, npcId, memory, playerMessage = "", action = "") {
  const interactionKind = parseInteractionKind(action, playerMessage);
  const cacheActionOnly = interactionKind === "give_item" || interactionKind === "hit";

  const memoryKey = memory.join("|") || "empty";
  const cacheKey = cacheActionOnly
    ? `response:${playerId}:${npcId}:${memoryKey}:action:${interactionKind}`
    : null;

  const ruleResponse = generateResponse(playerId, npcId, memory, playerMessage, interactionKind);

  if (ruleResponse && cacheActionOnly && cacheKey) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      console.log("⚡ Layer 2: Cache hit (action rule)");
      return cached;
    }
  }

  if (ruleResponse) {
    if (cacheActionOnly && cacheKey) {
      console.log("🟢 Layer 1: Rule-based (action, cached)");
      await redis.set(cacheKey, ruleResponse, { EX: 60 });
    } else {
      console.log("🟢 Layer 1: Rule-based (chat, no cache)");
    }
    return ruleResponse;
  }

  console.log("🔴 Layer 3: LLM fallback");
  const llmResponse = await generateLLMResponse(memory, playerId, npcId, playerMessage);
  return llmResponse;
}

export { decideResponse };
