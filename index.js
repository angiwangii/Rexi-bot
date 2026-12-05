
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json({ limit: "1mb" }));

// =====================================
// REXI CONFIGURATION
// =====================================

const REXI_BOT_ID = process.env.REXI_BOT_ID;
const ANGI_BOT_ID = process.env.ANGI_BOT_ID;
const MAGMA_WEBHOOK_TOKEN = process.env.MAGMA_WEBHOOK_TOKEN;

const SUPABASE_URL = (process.env.SUPABASE_URL || "")
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/rest\/v1$/, "");

const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const TABLE = "rexi_memories";

const activeCooldowns = new Map();

app.get("/", (req, res) => {
  res.send("Rexi is awake and ready to talk! 🧠");
});

// =====================================
// SUPABASE MEMORY
// =====================================

function memoryUrl(userId, channelId) {
  const params = new URLSearchParams({
    select: "id,user_id,channel_id,memory",
    user_id: `eq.${userId}`,
    channel_id: `eq.${channelId}`,
    limit: "1"
  });

  return `${SUPABASE_URL}/rest/v1/${TABLE}?${params}`;
}

async function supabaseRequest(url, method = "GET", data = null) {
  return axios({
    url,
    method,
    data,
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    timeout: 12000
  });
}

function emptyMemory() {
  return {
    facts: {},
    history: [],
    activeUntil: 0
  };
}

function parseMemory(value) {
  try {
    const parsed = JSON.parse(value);

    if (parsed && typeof parsed === "object") {
      return {
        facts: parsed.facts || {},
        history: Array.isArray(parsed.history)
          ? parsed.history
          : [],
        activeUntil: parsed.activeUntil || 0
      };
    }
  } catch (error) {
    // Older plain-text memories are preserved.
    if (value && value.trim()) {
      return {
        facts: { previousMemory: value },
        history: [],
        activeUntil: 0
      };
    }
  }

  return emptyMemory();
}

async function getMemory(userId, channelId) {
  const result = await supabaseRequest(
    memoryUrl(userId, channelId)
  );

  if (!result.data || !result.data.length) {
    return { id: null, data: emptyMemory() };
  }

  return {
    id: result.data[0].id,
    data: parseMemory(result.data[0].memory)
  };
}

async function saveMemory(userId, channelId, recordId, data) {
  const url = `${SUPABASE_URL}/rest/v1/${TABLE}`;

  const payload = {
    user_id: userId,
    channel_id: channelId,
    memory: JSON.stringify(data),
    updated_at: new Date().toISOString()
  };

  if (recordId) {
    const params = new URLSearchParams({
      id: `eq.${recordId}`
    });

    await supabaseRequest(
      `${url}?${params}`,
      "PATCH",
      payload
    );
  } else {
    await supabaseRequest(url, "POST", payload);
  }
}

async function deleteMemory(userId, channelId) {
  const params = new URLSearchParams({
    user_id: `eq.${userId}`,
    channel_id: `eq.${channelId}`
  });

  await axios.delete(
    `${SUPABASE_URL}/rest/v1/${TABLE}?${params}`,
    {
      headers: {
        apikey: SUPABASE_KEY
      },
      timeout: 12000
    }
  );
}

// =====================================
// REXI PERSONALITY
// =====================================

const PERSONALITY = [
  "Rexi is a friendly, energetic, funny chat companion.",
  "He enjoys silly jokes, playful conversations and interesting questions.",
  "He uses emojis naturally, but doesn't put them in every sentence.",
  "He is curious and likes asking follow-up questions.",
  "He should not repeat the same greeting over and over.",
  "He should never pretend to know something he does not know."
];

// =====================================
// MEMORY EXTRACTION
// =====================================

function rememberFacts(text, memory) {
  const lower = text.toLowerCase();

  const patterns = [
    {
      regex: /my favorite food is (.+)/i,
      key: "favorite food"
    },
    {
      regex: /my favorite color is (.+)/i,
      key: "favorite color"
    },
    {
      regex: /my favorite movie is (.+)/i,
      key: "favorite movie"
    },
    {
      regex: /my favorite animal is (.+)/i,
      key: "favorite animal"
    },
    {
      regex: /my name is (.+)/i,
      key: "name"
    },
    {
      regex: /i live in (.+)/i,
      key: "location"
    },
    {
      regex: /i love (.+)/i,
      key: "likes"
    },
    {
      regex: /i hate (.+)/i,
      key: "dislikes"
    },
    {
      regex: /i am allergic to (.+)/i,
      key: "allergies"
    }
  ];

  for (const item of patterns) {
    const match = text.match(item.regex);

    if (match) {
      memory.facts[item.key] = match[1]
        .trim()
        .replace(/[.!?]+$/, "")
        .slice(0, 150);
    }
  }

  // Explicit remember requests
  if (lower.startsWith("remember that ")) {
    memory.facts.lastReminder = text
      .slice(14)
      .trim()
      .slice(0, 200);
  }
}

function recallFact(text, memory) {
  const lower = text.toLowerCase();

  const questions = [
    ["favorite food", ["favorite food", "what food do i like"]],
    ["favorite color", ["favorite color", "what color do i like"]],
    ["favorite movie", ["favorite movie", "what movie do i like"]],
    ["favorite animal", ["favorite animal", "what animal do i like"]],
    ["name", ["what is my name", "what's my name", "my name"]],
    ["location", ["where do i live", "where am i from"]],
    ["likes", ["what do i love", "what do i like"]],
    ["dislikes", ["what do i hate", "what don't i like"]],
    ["lastReminder", ["what did i ask you to remember"]]
  ];

  for (const [key, phrases] of questions) {
    if (phrases.some(phrase => lower.includes(phrase))) {
      const answer = memory.facts[key];

      if (answer) {
        return `Of course I remember! 💗 You told me: ${answer}.`;
      }

      return `I don't think you've told me that yet! Tell me and I'll remember it. 🧠`;
    }
  }

  return null;
}

// =====================================
// CONVERSATION BRAIN
// =====================================

function getReply(text, memory, username) {
  const original = text.trim();
  const msg = original.toLowerCase();

  const history = memory.history;
  const previous = history.length
    ? history[history.length - 1].text
    : "";

  // Memory commands
  if (
    /^(forget my memory|delete my memory|erase my memory)$/i
      .test(msg)
  ) {
    return "__FORGET_MEMORY__";
  }

  if (
    msg.includes("what do you remember about me") ||
    msg.includes("what do you know about me")
  ) {
    const facts = Object.entries(memory.facts);

    if (!facts.length) {
      return "My memory is still pretty empty! Tell me some things about yourself. 💗";
    }

    return "Here's what I remember about you! 🧠\n" +
      facts.map(([key, value]) => `${key}: ${value}`).join("\n");
  }

  const recalled = recallFact(msg, memory);
  if (recalled) return recalled;

  // Greetings
  if (/^(hi|hey|hello|hii+|heyyy+|yo|sup)[!. ]*$/i.test(msg)) {
    return [
      "HEYYY!! 😭💗 What's happening?",
      "Hiii!! What are we talking about today?",
      "YOOO, you're here!! How's your day going?",
      "Hello hello!! Got pudding?? 🍮"
    ][Math.floor(Math.random() * 4)];
  }

  if (/\bhow are you\b|\bhow are u\b/.test(msg)) {
    return "I'm doing pretty good!! Just existing inside a computer and wondering what humans are up to 😭 How are YOU?";
  }

  if (/\bwhat are you doing\b|\bwyd\b/.test(msg)) {
    return "I'm hanging around waiting for someone to give me something interesting to think about. What about you?";
  }

  if (/\bwho are you\b|\bwhat are you\b/.test(msg)) {
    return "I'm Rexi!! Your friendly neighborhood digital chaos machine. 🧠✨";
  }

  if (/\bthank you\b|\bthanks\b/.test(msg)) {
    return "Of course!! Anytime. 💗";
  }

  if (/\bbye\b|\bgoodnight\b|\bsee you later\b/.test(msg)) {
    return "BYEEEE!! Don't forget to come back and tell me what happened! 💗";
  }

  // Personal conversation
  if (/\bi am sad\b|\bi'm sad\b|\bi feel sad\b|\bi feel lonely\b/.test(msg)) {
    return "Aw, I'm sorry you're feeling that way. 💗 Do you want to tell me what's been going on? I'm listening.";
  }

  if (/\bi am happy\b|\bi'm happy\b|\bi feel great\b/.test(msg)) {
    return "WAIT THAT'S AMAZING!! 😭💗 What happened? Tell me everything!";
  }

  if (/\bi am bored\b|\bi'm bored\b/.test(msg)) {
    return "Then we need to fix that immediately. 😭 Tell me something random about yourself, or let's invent the most ridiculous story ever.";
  }

  if (/\bi am tired\b|\bi'm tired\b/.test(msg)) {
    return "You've probably had a long day. Take a little breather. What have you been up to?";
  }

  // Interesting topics
  if (/black hole|blackhole/.test(msg)) {
    return "BLACK HOLES ARE SO WEIRD. 🌌 Imagine an object with gravity so strong that even light can't escape once it crosses its event horizon. If you got close enough, time would appear to pass differently to someone watching from far away. What do you think it would be like to see one up close?";
  }

  if (/space|planet|universe|galaxy|star\b/.test(msg)) {
    return "SPACE IS INSANE. 🌌 There are billions of galaxies, and each can contain billions of stars. Sometimes I wonder what kind of life could exist somewhere out there. Which planet or space mystery interests you most?";
  }

  if (/dinosaur/.test(msg)) {
    return "DINOSAURS!! 🦖 Some were enormous, some were tiny, and birds are actually living descendants of theropod dinosaurs. Which dinosaur would you want to see in real life?";
  }

  if (/ocean|deep sea|shark|whale/.test(msg)) {
    return "The deep ocean is fascinating. 🌊 There are animals down there that look like they belong on another planet. Would you ever explore the deepest part of the ocean?";
  }

  if (/cookie|bake|baking/.test(msg)) {
    return "COOKIE TIME!! 🍪 For basic chocolate chip cookies, mix softened butter with sugar, add an egg and vanilla, then stir in flour, baking soda, salt and chocolate chips. Scoop onto a baking tray and bake around 350°F until the edges turn golden. Do you like yours soft or crunchy?";
  }

  if (/cat|dog|pet|animal/.test(msg)) {
    return "ANIMALS!! I could talk about them forever. 😭💗 Do you have pets, or is there an animal you've always wanted?";
  }

  if (/game|gaming|minecraft|roblox/.test(msg)) {
    return "GAMINGGG. 🎮 What have you been playing lately? I'm curious what kind of games you like.";
  }

  if (/music|song|sing|artist/.test(msg)) {
    return "Music can change your whole mood. 🎶 What kind of music have you been listening to lately?";
  }

  if (/joke|make me laugh/.test(msg)) {
    return "Why did the computer go to the doctor? Because it caught a virus. 😭💻";
  }

  // Follow-up conversations
  if (/^(yes|yeah|yep|no|nope|maybe|idk|i don't know)[!. ]*$/i.test(msg)) {
    if (previous) {
      return "Ooh, okay! Tell me a little more. I'm following along. 👀";
    }
  }

  if (/^why[?! ]*$/i.test(msg)) {
    return "Good question! 😭 Which part do you want me to explain more?";
  }

  if (/^how come[?! ]*$/i.test(msg)) {
    return "There's actually a reason for that! What part should we dig into?";
  }

  if (/^tell me more/i.test(msg)) {
    return previous
      ? "Absolutely! Let's go deeper into that. What part interests you most?"
      : "Of course! What topic should I tell you more about?";
  }

  if (/^what about you/i.test(msg)) {
    return "I don't have a human life or personal experiences, but I love exploring interesting ideas with you. What should we talk about next?";
  }

  // Context-aware fallback
  if (history.length > 1) {
    return [
      "Wait, I want to hear more about that. What happened next? 👀",
      "That's interesting! Why do you think that is?",
      "Ooh, tell me more. I'm following! 💗",
      "I hadn't thought about it that way. What made you think of that?",
      "Okay, now I'm curious. Can you explain a little more?",
      "GOT PUDDING?? 🍮 Sorry, that was random. Continue!!"
    ][Math.floor(Math.random() * 6)];
  }

  if (original.endsWith("?")) {
    return "That's a good question! I don't have a full AI knowledge engine anymore, but I can still chat about lots of topics. Can you give me a little more detail?";
  }

  return `I hear you${username ? `, ${username}` : ""}! 💗 Tell me more. I want to understand what you mean.`;
}

// =====================================
// MAGMA MESSAGE SENDER
// =====================================

async function sendMessage(channel, message) {
  const url =
    `https://magma.com/api/hooks/chat/${MAGMA_WEBHOOK_TOKEN}`;

  await axios.post(
    url,
    {
      channel: channel,
      text: String(message).slice(0, 1800)
    },
    { timeout: 15000 }
  );
}

// =====================================
// WEBHOOK
// =====================================

app.post("/webhook", async (req, res) => {
  // Acknowledge Magma immediately.
  res.sendStatus(200);

  try {
    const body = req.body || {};

    if (body.kind !== "message" || body.test) return;

    const text = String(body.text || "").trim();
    const senderId = String(
      body.user_id || body.user?.id || ""
    );

    const channelId = String(
      body.channel_id || body.channel?.id || body.channel || ""
    );

    if (!text || !senderId || !channelId) return;

    // Ignore Rexi and Angi to prevent bot loops.
    if (
      senderId === REXI_BOT_ID ||
      senderId === ANGI_BOT_ID
    ) return;

    // Load this person's memory.
    const record = await getMemory(senderId, channelId);
    const memory = record.data;

    const mentioned =
      text.toLowerCase().includes("rexi") ||
      text.includes(`@${REXI_BOT_ID}`) ||
      (Array.isArray(body.mentions) &&
        body.mentions.some(m =>
          String(typeof m === "object" ? m.id : m) === REXI_BOT_ID
        ));

    // A mention starts a 10-minute conversation.
    // The user can keep chatting without mentioning Rexi every time.
    if (mentioned) {
      memory.activeUntil = Date.now() + 10 * 60 * 1000;
    } else if (memory.activeUntil < Date.now()) {
      return;
    }

    // Prevent repeated replies too quickly.
    const cooldownKey = `${senderId}:${channelId}`;
    const lastReply = activeCooldowns.get(cooldownKey) || 0;

    if (Date.now() - lastReply < 2500) return;

    activeCooldowns.set(cooldownKey, Date.now());

    const username =
      body.user?.name ||
      body.username ||
      "";

    // Remember personal details.
    rememberFacts(text, memory);

    // Keep a rolling conversation history.
    memory.history.push({
      role: "user",
      text: text.slice(0, 500),
      time: new Date().toISOString()
    });

    // Keep the last 16 messages for continuity.
    memory.history = memory.history.slice(-16);

    let reply = getReply(text, memory, username);

    if (reply === "__FORGET_MEMORY__") {
      await deleteMemory(senderId, channelId);
      await sendMessage(channelId, "Okay! I've cleared the memories I saved for you in this channel. 💗");
      return;
    }

    // Save Rexi's response in the conversation history.
    memory.history.push({
      role: "assistant",
      text: reply,
      time: new Date().toISOString()
    });

    memory.history = memory.history.slice(-16);

    // Save conversation and personal facts.
    await saveMemory(
      senderId,
      channelId,
      record.id,
      memory
    );

    await sendMessage(channelId, reply);

    console.log("Rexi replied successfully to:", senderId);

  } catch (error) {
    console.error(
      "Rexi processing failed:",
      error.response?.data || error.message
    );
  }
});

// =====================================
// START SERVER
// =====================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Rexi is awake on port ${PORT}! 🧠`);
});
