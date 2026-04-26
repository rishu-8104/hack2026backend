import redis from "../redisClient.js";

const publisher = redis;
const subscriber = redis.duplicate();

// connect subscriber
(async () => {
  await subscriber.connect();
})();

// 🔹 publish event
async function publishEvent(event) {
  await publisher.publish("npc-events", JSON.stringify(event));
}

// 🔹 subscribe to events
function subscribeToEvents(handleEvent) {
  subscriber.subscribe("npc-events", (message) => {
    const event = JSON.parse(message);
    handleEvent(event);
  });
}

export { publishEvent, subscribeToEvents };