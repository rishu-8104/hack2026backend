const memoryDB = {};
// structure: memoryDB[playerId][npcId] = [events]

export function storeEvent(playerId, npcId, action) {
  if (!memoryDB[playerId]) memoryDB[playerId] = {};
  if (!memoryDB[playerId][npcId]) memoryDB[playerId][npcId] = [];

  const event = {
    action,
    timestamp: Date.now(),
    importance: calculateImportance(action),
    summary: summarize(action)
  };

  memoryDB[playerId][npcId].push(event);
}

// Simple importance scoring
function calculateImportance(action) {
  if (action === "HELP") return 0.9;
  if (action === "ATTACK") return 1.0;
  return 0.5;
}

// Convert action → human memory
export function summarize(action) {
  if (action === "HELP") return "Player is kind and helpful";
  if (action === "ATTACK") return "Player is aggressive";
  if (action === "TALK") return "Player interacted before";
  return "Player did something";
}

// Retrieve top memories
export function getMemory(playerId, npcId) {
  const personal = memoryDB[playerId]?.[npcId] || [];
  const global = memoryDB["GLOBAL"]?.[playerId] || [];

  const combined = [...personal, ...global];

  return [...new Set(
    combined
      .filter(e => e.importance >= 0.7)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 5)
      .map(e => e.summary)
  )];
}

// Useful for action inference when clients call /event then /response separately.
export function getLatestAction(playerId, npcId) {
  const personal = memoryDB[playerId]?.[npcId] || [];
  if (personal.length === 0) return null;
  return personal[personal.length - 1].action || null;
}

export function storeGlobalEvent(playerId, summary) {
  if (!memoryDB["GLOBAL"]) memoryDB["GLOBAL"] = {};
  if (!memoryDB["GLOBAL"][playerId]) memoryDB["GLOBAL"][playerId] = [];

  memoryDB["GLOBAL"][playerId].push({
    summary,
    timestamp: Date.now(),
    importance: 0.7
  });
}
