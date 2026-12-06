```javascript
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const BOT_ID = process.env.REX_BOT_ID || process.env.REXI_BOT_ID;
const TOKEN = process.env.MAGMA_WEBHOOK_TOKEN;

const CHAT_URL = `https://magma.com/api/hooks/chat/${TOKEN}`;

// Each user gets their own game.
const games = new Map();

// Prevent duplicate message processing.
const processedMessages = new Set();

// ------------------------------
// HELPERS
// ------------------------------

function clean(message) {
  return String(message || "")
    .toLowerCase()
    .replace(/[^\w\s+\-*/().=×÷]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ------------------------------
// MATH
// ------------------------------

function calculateMath(message) {
  let expression = message
    .toLowerCase()
    .replace(/what is|what's|calculate|solve|answer|math/gi, "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/(\d)\s*x\s*(\d)/g, "$1*$2")
    .replace(/,/g, "")
    .replace(/=/g, "")
    .trim();

  // Only allow basic mathematical expressions.
  if (!/^[\d+\-*/().\s]+$/.test(expression)) {
    return null;
  }

  if (!/\d/.test(expression) || !/[+\-*/]/.test(expression)) {
    return null;
  }

  try {
    const answer = Function(
      '"use strict"; return (' + expression + ')'
    )();

    if (!Number.isFinite(answer)) return null;

    return `The answer is ${answer}!`;
  } catch {
    return null;
  }
}

// ------------------------------
// GUESSING GAME
// REX GUESSES YOUR NUMBER
// ------------------------------

function startGame(key) {
  const game = {
    min: 1,
    max: 10,
    guess: 5
  };

  games.set(key, game);

  return `Think of a number between 1 and 10!

Is your number 5?

Say HIGHER, LOWER, or CORRECT!`;
}

function playGame(key, message) {
  const game = games.get(key);
  if (!game) return null;

  const text = clean(message);

  if (text === "higher" || text === "too high") {
    game.min = game.guess + 1;
  } else if (text === "lower" || text === "too low") {
    game.max = game.guess - 1;
  } else if (
    text === "correct" ||
    text === "yes" ||
    text === "right"
  ) {
    games.delete(key);

    return `I GOT IT! Your number was ${game.guess}! 🎉`;
  } else {
    return null;
  }

  if (game.min > game.max) {
    games.delete(key);

    return "Hmm, those answers don't match! Start a new game.";
  }

  game.guess = Math.floor(
    (game.min + game.max) / 2
  );

  return `Is your number ${game.guess}?

Say HIGHER, LOWER, or CORRECT!`;
}

// ------------------------------
// SEND MESSAGE
// ------------------------------

async function sendMessage(channel, message) {
  if (!TOKEN) {
    console.error("Missing MAGMA_WEBHOOK_TOKEN.");
    return;
  }

  await axios.post(CHAT_URL, {
    channel,
    text: message
  });
}

// ------------------------------
// WEBHOOK
// ------------------------------

app.get("/", (req, res) => {
  res.send("Rex is awake!");
});

app.post("/webhook", async (req, res) => {
  res.sendStatus(200);

  try {
    const body = req.body;

    if (!body || body.kind !== "message") return;
    if (body.test) return;

    const message = body.text || "";
    const channel = body.channel;

    const senderId = String(
      body.user_id ||
      body.user?.id ||
      body.sender?.id ||
      "unknown"
    );

    if (!message.trim() || !channel) return;

    // Ignore Rex's own messages.
    if (BOT_ID && senderId === BOT_ID) return;

    // Prevent duplicate messages.
    const messageId = body.id || body.message_id;

    if (messageId) {
      if (processedMessages.has(messageId)) return;

      processedMessages.add(messageId);

      setTimeout(() => {
        processedMessages.delete(messageId);
      }, 60000);
    }

    const key = `${channel}:${senderId}`;

    // Check whether Rex was mentioned.
    const mentioned = /\brex(?:i)?\b/i.test(message);

    // Remove Rex's name.
    const userMessage = message
      .replace(/\brex(?:i)?\b/gi, "")
      .trim();

    const text = clean(userMessage);

    // Continue an active guessing game.
    if (games.has(key)) {
      const reply = playGame(key, text);

      if (reply) {
        await sendMessage(channel, reply);
      }

      return;
    }

    // Only respond when mentioned.
    if (!mentioned) return;

    let reply = null;

    // ------------------------------
    // FEATURE 1: GREETINGS
    // ------------------------------

    if (
      /^(hi+|hey+|hello+|heya+|hiya+|hii+|hiii+|yo+|sup|wassup|howdy|good morning|good afternoon|good evening|gm|gn|greetings|heyo|hola|hai+|hewwo|hallo|ello|what's up|whats up)(\s|!|\?|\.|$)/i.test(text)
    ) {
      reply = "HIIII! What's up? 🎀";
    }

    // ------------------------------
    // FEATURE 2: MATH
    // ------------------------------

    if (!reply) {
      reply = calculateMath(text);
    }

    // ------------------------------
    // FEATURE 3: GUESSING GAME
    // ------------------------------

    if (
      !reply &&
      (
        text.includes("guess a number") ||
        text.includes("guess my number") ||
        text.includes("number game") ||
        text.includes("guessing game") ||
        text.includes("guess the number")
      )
    ) {
      reply = startGame(key);
    }

    // No unnecessary replies.
    if (!reply) return;

    console.log("Incoming:", message);
    console.log("Sender:", senderId);
    console.log("Reply:", reply);

    await sendMessage(channel, reply);

  } catch (error) {
    console.error(
      "Webhook error:",
      error.response?.data || error.message
    );
  }
});

// ------------------------------
// START SERVER
// ------------------------------

app.listen(PORT, () => {
  console.log(`Rex is running on port ${PORT}`);
});
```
