import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY;
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;
const SYSTEM_PROMPT = `
You are a villager in Birchcreek.
Actions: [talk, giveItem, hit].
Rules: Short dialogue. Don't forgive hits easily. Hit back if trust < 20.
Output JSON only: {"dialogue": "...", "actions": [], "memory_update": {"summary": "...", "importance": 0-10}}
`.trim();

const model = genAI
  ? genAI.getGenerativeModel({
      model: "gemini-flash-latest",
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 32
      }
    })
  : null;

const lastReplyByQuestion = new Map();

function normalize(text) {
  return (text || "").trim().replace(/\s+/g, " ");
}

function toOneLineTenWords(text) {
  const firstLine = normalize((text || "").split(/\r?\n/)[0] || "");
  if (!firstLine) return "";
  const words = firstLine.split(" ").filter(Boolean).slice(0, 10);
  return words.join(" ");
}

function isLowQuality(answer, question) {
  const a = normalize(answer).toLowerCase();
  const q = normalize(question).toLowerCase();
  if (!a) return true;
  if (a.length < 8) return true;
  if (a.split(" ").length < 2) return true;
  if (q && (a === q || q.includes(a))) return true;
  return false;
}

function npcFallback(question, avoid = "") {
  const q = normalize(question).toLowerCase();
  if (q.includes("which village") || q.includes("what village") || q.includes("where are we")) {
    return pickOne([
      "This is Birchcreek, a quiet village with restless secrets.",
      "You stand in Birchcreek, traveler, among uneasy folk.",
      "Birchcreek is this village; keep your wits about you."
    ], avoid);
  }
  if (q.includes("northern road")) {
    return pickOne([
      "Bandits roam north at dusk; travel there only by daylight.",
      "Avoid the northern road after dusk; raiders hunt lone travelers.",
      "Take companions north; bandits shadow that road after sunset."
    ], avoid);
  }
  if (q.includes("danger") || q.includes("fear")) {
    return pickOne([
      "Keep to lit paths; ambushers wait near the tree line.",
      "Stay on the main road; scouts report ambushes in shadows.",
      "Travel by day and avoid bends where visibility is poor."
    ], avoid);
  }
  if (q.includes("who") || q.includes("rule") || q.includes("king")) {
    return pickOne([
      "The old council rules here, though whispers question their motives.",
      "Council elders govern this town, but trust in them is thin.",
      "Power rests with the council, not everyone believes their promises."
    ], avoid);
  }
  if (q.includes("where") || q.includes("find")) {
    return pickOne([
      "Follow lanterns to the square; the keeper helps at dawn.",
      "Try the east square at sunrise; ask the keeper there.",
      "Head toward the lit market; locals near dawn know routes."
    ], avoid);
  }
  if (q.includes("what")) {
    return pickOne([
      "Old ruins hide secrets; move slowly and watch every shadow.",
      "This place keeps dangerous truths; ask gently and stay alert.",
      "Much is hidden here; caution matters more than courage."
    ], avoid);
  }
  return pickOne([
    "Ask plainly, traveler; I can guide you if you're careful.",
    "Speak clearly and I'll share what knowledge this town permits.",
    "I know a little; ask direct and I will answer."
  ], avoid);
}

function pickOne(options, avoid = "") {
  const list = Array.isArray(options) ? options : [];
  if (list.length === 0) return "";
  const avoided = normalize(avoid);
  const filtered = avoided ? list.filter(o => normalize(o) !== avoided) : list;
  const source = filtered.length > 0 ? filtered : list;
  const idx = Math.floor(Math.random() * source.length);
  return source[idx];
}

async function generateLLMResponse(memory, playerId, npcId, playerMessage = "") {
  try {
    if (!model) return "Something feels off...";
    console.log("[LLM] Question:", playerMessage || "(none)");

    const context = memory.length > 0 ? memory.slice(0, 3).join(", ") : "No known memory";
    const prompt = `
System context:
${SYSTEM_PROMPT}

You are NPC ${npcId} speaking to player ${playerId}.
Known memory: ${context}
Player question: ${playerMessage || "No specific question"}
If asked location/village, explicitly say "Birchcreek".
Return exactly one useful sentence with concrete detail or advice.
Stay in character, avoid repeating the question, avoid vague placeholders.
Use one line only, maximum 10 words.
`;

    const result = await model.generateContent(prompt);
    let text = toOneLineTenWords(result.response.text());

    const questionKey = normalize(playerMessage).toLowerCase();
    const previous = lastReplyByQuestion.get(questionKey) || "";

    // Retry once if the first output is empty or too weak.
    if (isLowQuality(text, playerMessage)) {
      const retry = await model.generateContent(
        `As NPC ${npcId}, answer this in one strong sentence with a concrete warning or tip: "${playerMessage || "Say something in character."}"`
      );
      text = toOneLineTenWords(retry.response.text());
    }

    if (isLowQuality(text, playerMessage)) {
      text = toOneLineTenWords(npcFallback(playerMessage, previous));
    }

    const lowered = normalize(text).toLowerCase();
    if (lowered.includes("tread carefully") && lowered.includes("road grows quiet")) {
      text = toOneLineTenWords(npcFallback(playerMessage, previous));
    }

    // If identical to the previous reply for the same question, force a different phrasing.
    if (previous && normalize(text) === normalize(previous)) {
      const alt = await model.generateContent(
        `Answer differently from this sentence: "${previous}". Question: "${playerMessage || "No specific question"}". One line, max 10 words.`
      );
      const altText = toOneLineTenWords(alt.response.text());
      if (!isLowQuality(altText, playerMessage) && normalize(altText) !== normalize(previous)) {
        text = altText;
      } else {
        text = toOneLineTenWords(npcFallback(playerMessage, previous));
      }
    }

    console.log("[LLM] Response:", text || "(empty)");
    if (questionKey) lastReplyByQuestion.set(questionKey, text);
    return text || "I have nothing to say.";
  } catch (err) {
    console.error("LLM error:", err.message);
    return "Something feels off...";
  }
}

export { generateLLMResponse };
