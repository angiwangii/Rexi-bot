const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const BOT_ID = process.env.REXI_BOT_ID || process.env.REX_BOT_ID;
const TOKEN = process.env.MAGMA_WEBHOOK_TOKEN;
const CHAT_URL = `https://magma.com/api/hooks/chat/${TOKEN}`;

const games = new Map();
const processedMessages = new Set();

// CLEAN MESSAGES
function clean(message) {
  return String(message || "").toLowerCase().replace(/\s+/g, " ").trim();
}

// FEATURE 1: GREETINGS
function isGreeting(message) {
  return /^(hi+|hey+|hello+|heya+|hiya+|heyyy*|yo+|sup|wassup|what's up|whats up|howdy|gm|gn|good morning|good afternoon|good evening|greetings|heyo|hola|hai+|hewwo|hallo|ello)[!.?]*$/i.test(message);
}

// FEATURE 2: MATH
function calculateMath(message) {
  let expression = clean(message)
    .replace(/what is|what's|calculate|solve|answer|math|please|equals|equal to/gi, " ")
    .replace(/multiplied by|times/gi, "*")
    .replace(/divided by/gi, "/")
    .replace(/plus/gi, "+")
    .replace(/minus/gi, "-")
    .replace(/[×x]/g, "*")
    .replace(/÷/g, "/")
    .replace(/,/g, "")
    .replace(/=/g, "")
    .trim();

  if (!/^[\d+\-*/().\s]+$/.test(expression)) return null;
  if (!/\d/.test(expression) || !/[+\-*/]/.test(expression)) return null;

  try {
    const answer = Function(
      '"use strict"; return (' + expression + ")"
    )();

    if (!Number.isFinite(answer)) return null;

    return `The answer is ${answer}!`;
  } catch {
    return null;
  }
}

// FEATURE 3: NUMBER GUESSING GAME
// REX GUESSES YOUR NUMBER
function startGame(key) {
  games.set(key, {
    min: 1,
    max: 10,
    guess: 5
  });

  return "Think of a number between 1 and 10!\n\nIs your number 5?\n\nTell me HIGHER, LOWER, or CORRECT!";
}

function playGame(key, message) {
  const game = games.get(key);
  if (!game) return null;

  const text = clean(message);

  if (text === "higher" || text === "too low") {
    game.min = game.guess + 1;
  } else if (text === "lower" || text === "too high") {
    game.max = game.guess - 1;
  } else if (["correct", "yes", "right"].includes(text)) {
    games.delete(key);
    return `I GOT IT! Your number was ${game.guess}! 🎉`;
  } else if (["stop game", "quit game", "end game"].includes(text)) {
    games.delete(key);
    return "Game ended!";
  } else {
    return null;
  }

  if (game.min > game.max) {
    games.delete(key);
    return "Your answers don't match! Start a new game.";
  }

  game.guess = Math.floor((game.min + game.max) / 2);

  return `Is your number ${game.guess}?\n\nTell me HIGHER, LOWER, or CORRECT!`;
}

// SEND MESSAGE
async function sendMessage(channel, message) {
  if (!TOKEN) {
    throw new Error("Missing MAGMA_WEBHOOK_TOKEN environment variable");
  }

  await axios.post(CHAT_URL, {
    channel,
    text: message
  });
}

// WEBHOOK
app.get("/", (req, res) => {
  res.send("Rex is awake!");
});

app.post("/webhook", async (req, res) => {
  res.sendStatus(200);

  try {
    const body = req.body;

    if (!body || body.kind !== "message" || body.test) return;

    const message = String(body.text || "");
    const channel = body.channel;

    const senderId = String(
      body.user_id ||
      body.user?.id ||
      body.sender?.id ||
      "unknown"
    );

    if (!message.trim() || !channel) return;

    // Ignore Rex's own messages.
    if (BOT_ID && senderId === String(BOT_ID)) return;

    // Prevent duplicate messages.
    const messageId = body.id || body.message_id;

    if (messageId) {
      if (processedMessages.has(String(messageId))) return;

      processedMessages.add(String(messageId));

      setTimeout(() => {
        processedMessages.delete(String(messageId));
      }, 60000);
    }

    const key = `${channel}:${senderId}`;
    const mentioned = /\brex(?:i)?\b/i.test(message);

    const userMessage = message
      .replace(/\brex(?:i)?\b/gi, " ")
      .trim();

    const text = clean(userMessage);

    // Continue an active game without another mention.
    if (games.has(key)) {
      const reply = playGame(key, text);

      if (reply) {
        console.log("Game reply:", reply);
        await sendMessage(channel, reply);
      }

      return;
    }

    // Outside a game, Rex must be mentioned.
    if (!mentioned) return;

    let reply = null;

    // GREETINGS
    if (isGreeting(text)) {
      reply = "HIIII! What's up? 🎀";
    } else {
      // MATH
      reply = calculateMath(text);
    }

    // NUMBER GAME
    if (!reply && (
      text.includes("guess a number") ||
      text.includes("guess my number") ||
      text.includes("guess the number") ||
      text.includes("number game") ||
      text.includes("guessing game")
    )) {
      reply = startGame(key);
    }

    // Ignore everything else.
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

// START SERVER
app.listen(PORT, () => {
  console.log(`Rex is running on port ${PORT}`);
});
