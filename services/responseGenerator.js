/** UI / API: give item vs hit — rule-only, cacheable in decisionEngine. */
function parseInteractionKind(action, playerMessage = "") {
  const raw = (action || "").trim().toLowerCase().replace(/\s+/g, "_");
  const msg = (playerMessage || "").trim().toLowerCase();
  if (
    ["give_item", "giveitem", "give", "help"].includes(raw) ||
    msg === "give item" ||
    msg.includes("give_item")
  ) {
    return "give_item";
  }
  if (
    ["hit", "attack", "hit_npc", "hitnpc"].includes(raw) ||
    msg === "hit npc" ||
    /^hit\b/.test(msg) ||
    /^attack\b/.test(msg)
  ) {
    return "hit";
  }
  return null;
}

function generateResponse(playerId, npcId, memory, playerMessage = "", interactionKind = null) {
  const mem = Array.isArray(memory) ? memory : [];
  const mostRecentMemory = mem[0] || "";
  const remembersHelp = mem.includes("Player is kind and helpful");
  const remembersAttack = mem.includes("Player is aggressive");

  if (interactionKind === "give_item") {
    if (mem.length === 0) {
      return "Thanks for the gift, stranger—I won't forget this.";
    }
    if (remembersAttack) {
      return "You hit me before. One gift does not earn my trust.";
    }
    if (remembersHelp) {
      return "You helped me last time. I remember your kindness.";
    }
    return "I'll take this. Choose your next steps carefully.";
  }

  if (interactionKind === "hit") {
    if (mem.length === 0) {
      return "You strike a villager unprovoked? Get back before I raise the alarm.";
    }
    if (remembersHelp) {
      return "We trusted you, and you answered with blows—leave my sight.";
    }
    if (remembersAttack) {
      return "Another swing? Step back or you'll learn how we handle brawlers here.";
    }
    return "Hands off—one more strike and you'll regret it.";
  }

  const message = (playerMessage || "").trim().toLowerCase();
  const isGreeting = /^(hi|hello|hey|yo|greetings)\b/.test(message);
  const isMemoryPrompt = /(remember|know me|who am i|trust me)/.test(message);
  const isRuleEligible = !message || isGreeting || isMemoryPrompt;

  if (!isRuleEligible) return null;

  if (mem.length === 0) return "Hello stranger.";
  if (mostRecentMemory === "Player is aggressive" || remembersAttack) {
    return "I remember you hit me last time. I will not help you.";
  }
  if (mostRecentMemory === "Player is kind and helpful" || remembersHelp) {
    return "You helped me last time. I can help you now.";
  }
  return "I feel like I’ve seen you before.";
}

export { generateResponse, parseInteractionKind };
