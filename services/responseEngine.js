import redis from "../redisClient.js";

async function generateResponse(playerId, npcId, memory) {

  // 🔹 NEW: cache depends on memory
  const memoryKey = memory.join("|");
  const cacheKey = `response:${playerId}:${npcId}:${memoryKey}`;

  // 🔹 1. Check cache
  const cached = await redis.get(cacheKey);
  if (cached) {
    console.log("⚡ Cache hit");
    return cached;
  }

  console.log("❌ Cache miss");

  let response = "Hello stranger.";

  if (!memory || memory.length === 0) {
    response = "Hello stranger.";
  } else if (memory.includes("Player is kind and helpful")) {
    response = "Good to see you again, my friend. I remember your kindness.";
  } else if (memory.includes("Player is aggressive")) {
    response = "I don’t trust you… stay away.";
  } else {
    response = "I feel like I’ve seen you before.";
  }

  // 🔹 2. Store in Redis
  await redis.set(cacheKey, response, { EX: 60 });

  return response;
}

export { generateResponse };