import "dotenv/config";
import express from "express";
import cors from "cors";
import bodyParser from "body-parser";

import { storeEvent, getMemory, getLatestAction, storeGlobalEvent, summarize } from "./memory/memoryStore.js";
import { decideResponse } from "./services/decisionEngine.js";
import { publishEvent, subscribeToEvents } from "./services/pubsub.js";
const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = 8000;

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// 🔹 Store Event
app.post("/event", async (req, res) => {
  const { player_id, npc_id, action } = req.body;

  storeEvent(player_id, npc_id, action);

  // 🔥 NEW: broadcast event to all NPCs
  await publishEvent({
    player_id,
    npc_id,
    action,
    summary: summarize(action)
  });

  res.json({ status: "event stored" });
});

// 🔹 Get Response
app.post("/response", async (req, res) => {
  const { player_id, npc_id, message, query, text, action } = req.body;
  const playerMessage = message || query || text || "";
  const latestAction = getLatestAction(player_id, npc_id);
  const inferredAction =
    action ||
    (!playerMessage && (latestAction === "HELP" || latestAction === "ATTACK")
      ? latestAction
      : "");

  const memory = getMemory(player_id, npc_id);
  const response = await decideResponse(player_id, npc_id, memory, playerMessage, inferredAction);

  res.send(response);
});

subscribeToEvents((event) => {
  console.log("📡 Received global event:", event);

  // store globally so other NPCs can know
  storeGlobalEvent(event.player_id, event.summary);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});