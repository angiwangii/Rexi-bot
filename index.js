
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const BOT_ID = process.env.REXI_BOT_ID;
const TOKEN = process.env.MAGMA_WEBHOOK_TOKEN;
const TENOR_KEY = process.env.TENOR_API_KEY;

const CHAT_URL = `https://magma.com/api/hooks/chat/${TOKEN}`;

const conversations = new Map();
const SESSION_TIME = 15 * 60 * 1000;

const GIF_SEARCHES = [
  { words: ["lol", "lmao", "haha", "funny", "laugh"], query: "funny laughing reaction" },
  { words: ["sad", "cry", "crying", "upset"], query: "cute crying reaction" },
  { words: ["love", "ily", "hug", "affection"], query: "cute hugging reaction" },
  { words: ["dance", "dancing", "party"], query: "funny dancing reaction" },
  { words: ["confused", "what", "huh"], query: "confused reaction" },
  { words: ["wow", "omg", "shocked", "surprised"], query: "shocked surprised reaction" },
  { words: ["angry", "mad", "annoyed"], query: "funny angry reaction" },
  { words: ["pudding", "dessert"], query: "cute pudding dessert" },
  { words: ["bored", "boring"], query: "bored reaction" },
  { words: ["happy", "excited", "yay"], query: "happy excited reaction" }
];

function random(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function clean(message) {
  return String(message || "")
    .toLowerCase()
    .replace(/[^\w\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findGifSearch(message) {
  const text = clean(message);

  return GIF_SEARCHES.find(category =>
    category.words.some(word => text.includes(word))
  );
}

async function getGif(query) {
  if (!TENOR_KEY) return null;

  try {
    const response = await axios.get(
      "https://tenor.googleapis.com/v2/search",
      {
        params: {
          q: query,
          key: TENOR_KEY,
          limit: 5,
          media_filter: "gif",
          contentfilter: "medium"
        },
        timeout: 10000
      }
    );

    const results = response.data.results || [];
    if (!results.length) return null;

    const chosen = random(results);
    return chosen.media_formats?.gif?.url || null;
  } catch (error) {
    console.error("GIF search error:", error.message);
    return null;
  }
}

function getReply(message, data) {
  const text = clean(message);

  if (text.includes("would you rather")) {
    data.game = "wyr";

    const questions = [
      "Would you rather fly or become invisible?",
      "Would you rather have a pet dragon or a pet dinosaur?",
      "Would you rather live underwater or in space?",
      "Would you rather have unlimited pudding or unlimited pizza?",
      "Would you rather read minds or see the future?",
      "Would you rather travel to the past or the future?"
    ];

    return random(questions);
  }

  if (data.game === "wyr") {
    if (text.includes("option 1") || text.includes("first")) {
      return random([
        "Interesting choice! Explain yourself. 👀",
        "Okayyy, I see you!",
        "I might have picked that too. Maybe."
      ]);
    }

    if (text.includes("option 2") || text.includes("second")) {
      return random([
        "YOU CHOSE THAT?! 😭 Why?",
        "Bold choice. I respect it.",
        "I wasn't expecting that answer!"
      ]);
    }

    if (text.includes("another") || text.includes("next")) {
      return getReply("would you rather", data);
    }
  }

  if (text.includes("stop the game") || text.includes("end the game")) {
    data.game = "";
    return "Game over! What should we do now?";
  }

  if (text.includes("hello") || text === "hi" || text.startsWith("hey")) {
    return random([
      "HEYYYY!! What's happening? 😭",
      "Oh look who's here!",
      "HELLOOO. Tell me everything.",
      "Well, well, well. Who do we have here?"
    ]);
  }

  if (text.includes("bored")) {
    return "Bored already?! Let's play something. Would You Rather, anyone? 😭";
  }

  if (text.includes("sad") || text.includes("upset")) {
    return random([
      "Aw, do you want to talk about it?",
      "I'm listening. Tell me what's going on.",
      "That's rough. I'm here with you."
    ]);
  }

  if (text.includes("what are you doing") || text.includes("wyd")) {
    return random([
      "Thinking about pudding. 🍮",
      "Planning my next act of digital mischief.",
      "Talking to you, obviously."
    ]);
  }

  if (text.includes("who are you")) {
    return "I'm Rexi! Your local source of chaos and questionable opinions.";
  }

  if (text.includes("thank")) {
    return "Anytime! I'm amazing like that. 😌";
  }

  if (text.includes("bye")) {
    data.game = "";
    return "BYEEE! Come back soon!";
  }

  if (text.includes("joke")) {
    return random([
      "Why did the computer get cold? It left its Windows open. 😭",
      "What do you call a sleeping dinosaur? A dino-snore.",
      "I tried to make a belt out of watches. It was a waist of time."
    ]);
  }

  if (text.includes("?")) {
    return random([
      "That's a good question. What do YOU think?",
      "Hmm. Tell me a little more about what you mean.",
      "Interesting question! Let's think about it."
    ]);
  }

  return random([
    "WAIT, tell me more.",
    "Okay, I'm listening.",
    "HELP, I wasn't expecting that.",
    "And what happened next?",
    "I have questions. Many questions.",
    "Go on. I'm curious."
  ]);
}

async function sendMessage(channel, text) {
  if (!TOKEN) {
    console.error("Missing MAGMA_WEBHOOK_TOKEN.");
    return;
  }

  await axios.post(CHAT_URL, {
    channel,
    text
  });
}

app.get("/", (req, res) => {
  res.send("Rexi is running with GIF reactions!");
});

app.post("/webhook", async (req, res) => {
  res.sendStatus(200);

  try {
    const body = req.body;

    if (!body || body.kind !== "message" || body.test) return;

    const message = body.text || "";
    const channel = body.channel;

    const senderId = String(
      body.user_id ||
      body.user?.id ||
      body.sender?.id ||
      "unknown"
    );

    if (!message.trim() || !channel) return;
    if (senderId === BOT_ID) return;

    const key = `${channel}:${senderId}`;
    const existing = conversations.get(key);

    if (
      existing &&
      Date.now() - existing.lastActive > SESSION_TIME
    ) {
      conversations.delete(key);
    }

    const active = conversations.has(key);
    const mentionsRexi = /\brexi\b|\brex\b/i.test(message);

    if (!mentionsRexi && !active) return;

    const data = conversations.get(key) || {
      lastActive: Date.now(),
      game: ""
    };

    data.lastActive = Date.now();

    const userMessage = message
      .replace(/\brexi\b/gi, "")
      .replace(/\brex\b/gi, "")
      .trim() || message;

    const reply = getReply(userMessage, data);

    conversations.set(key, data);

    await sendMessage(channel, reply);

    // Sometimes add a GIF that matches the message.
    const gifCategory = findGifSearch(userMessage);

    if (gifCategory && Math.random() < 0.65) {
      const gifUrl = await getGif(gifCategory.query);

      if (gifUrl) {
        await sendMessage(channel, gifUrl);
      }
    }

    console.log("Message:", message);
    console.log("Rexi replied:", reply);

  } catch (error) {
    console.error(
      "Webhook error:",
      error.response?.data || error.message
    );
  }
});

setInterval(() => {
  const now = Date.now();

  for (const [key, data] of conversations.entries()) {
    if (now - data.lastActive > SESSION_TIME) {
      conversations.delete(key);
    }
  }
}, 5 * 60 * 1000);

app.listen(PORT, () => {
  console.log(`Rexi is running on port ${PORT}`);
});
