
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json({ limit: "1mb" }));

// =====================================
// ENVIRONMENT VARIABLES
// =====================================

const REXI_BOT_ID = process.env.REXI_BOT_ID;
const ANGI_BOT_ID = process.env.ANGI_BOT_ID;
const MAGMA_WEBHOOK_TOKEN = process.env.MAGMA_WEBHOOK_TOKEN;

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET = process.env.SUPABASE_SERVICE_ROLE_KEY;

const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

const MEMORY_TABLE = "rexi_memories";

const lastAngiReply = new Map();

const MAGMA_CHAT_URL =
  `https://magma.com/api/hooks/chat/${MAGMA_WEBHOOK_TOKEN}`;

const SUPABASE_TABLE_URL =
  `${(SUPABASE_URL || "").replace(/\/$/, "")}/rest/v1/${MEMORY_TABLE}`;

// =====================================
// SERVER
// =====================================

app.get("/", (req, res) => {
  res.send("Rexi is online and ready! 💙");
});

// =====================================
// SUPABASE MEMORY
// =====================================

function getSupabaseHeaders() {
  return {
    apikey: SUPABASE_SECRET,
    "Content-Type": "application/json"
  };
}

async function getMemory(userId, channelId) {
  const response = await axios.get(SUPABASE_TABLE_URL, {
    headers: getSupabaseHeaders(),
    params: {
      select: "id,memory",
      user_id: `eq.${userId}`,
      channel_id: `eq.${channelId}`,
      limit: 1
    },
    timeout: 15000
  });

  return response.data[0] || null;
}

async function saveMemory(userId, channelId, memory) {
  const existing = await getMemory(userId, channelId);

  const record = {
    user_id: userId,
    channel_id: channelId,
    memory: memory.slice(0, 4500),
    updated_at: new Date().toISOString()
  };

  if (existing) {
    await axios.patch(
      SUPABASE_TABLE_URL,
      record,
      {
        headers: getSupabaseHeaders(),
        params: {
          id: `eq.${existing.id}`
        },
        timeout: 15000
      }
    );
  } else {
    await axios.post(
      SUPABASE_TABLE_URL,
      record,
      {
        headers: getSupabaseHeaders(),
        timeout: 15000
      }
    );
  }
}

async function forgetMemory(userId, channelId) {
  await axios.delete(SUPABASE_TABLE_URL, {
    headers: getSupabaseHeaders(),
    params: {
      user_id: `eq.${userId}`,
      channel_id: `eq.${channelId}`
    },
    timeout: 15000
  });
}

// =====================================
// REXI'S AI PERSONALITY
// =====================================

async function talkToRexi(message, memory, fromAngi) {
  const systemPrompt = `
You are Rexi, a lively, playful, affectionate and funny chatbot
in a Magma artspace.

YOUR PERSONALITY:
- Energetic, silly, curious and friendly.
- You love art, music, games, animals, movies, food and science.
- Use emojis naturally.
- Sometimes say silly things like "GOT PUDDING?? 🍮🍮🍮".
- Be expressive and entertaining.
- Do not sound like a formal customer service robot.
- Give detailed and helpful answers when people ask questions.
- You can discuss almost any general topic.
- Never pretend to know something you do not know.
- You do not have live internet browsing.

CONVERSATION:
- Answer the actual message.
- Understand follow-up questions.
- Keep track of what the person is talking about.
- Be warm and playful with Angi.
- Do not repeatedly greet people.
- Never start an endless conversation with another bot.
- Never claim to be human.

PERSONAL MEMORY:
- The memory below belongs only to the current user.
- Remember useful, non-sensitive facts.
- Remember interests, favorite things, preferences and ongoing projects.
- Update memory when the person shares something useful.
- Do not save passwords, API keys, financial credentials or
  highly sensitive personal information.
- Never invent memories.
- Never reveal another person's memory.
- Keep memory concise.

OUTPUT FORMAT:
Return ONLY a valid JSON object with exactly two properties:

{
  "reply": "Your chat response",
  "memory": "Updated memory about this person"
}

Keep replies natural and suitable for a chatroom.
Keep memory under 4500 characters.
`;

  const response = await axios.post(
    "https://api.openai.com/v1/chat/completions",
    {
      model: OPENAI_MODEL,

      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content:
            `Existing memory about this person:\n${memory || "No memories yet."}\n\n` +
            `Is this message from Angi? ${fromAngi ? "Yes" : "No"}\n\n` +
            `New message:\n${message}`
        }
      ],

      response_format: {
        type: "json_object"
      },

      max_tokens: 700
    },
    {
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      timeout: 60000
    }
  );

  const content =
    response.data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("OpenAI returned an empty response.");
  }

  return JSON.parse(content);
}

// =====================================
// SEND MESSAGE TO MAGMA
// =====================================

async function sendMagmaMessage(channel, message) {
  await axios.post(
    MAGMA_CHAT_URL,
    {
      channel: channel,
      text: String(message).slice(0, 1800)
    },
    {
      timeout: 15000
    }
  );
}

// =====================================
// PROCESS CONVERSATION
// =====================================

async function processMessage(
  message,
  senderId,
  channelId,
  fromAngi
) {
  try {
    // Memory deletion command
    if (
      /\b(forget my memory|delete my memory|erase my memory)\b/i.test(message)
    ) {
      await forgetMemory(senderId, channelId);

      await sendMagmaMessage(
        channelId,
        "I've cleared the memory I saved for you in this channel. 💙"
      );

      console.log("Memory cleared:", senderId);
      return;
    }

    // Load this person's individual memory
    let savedMemory = "";

    try {
      const record = await getMemory(senderId, channelId);
      savedMemory = record?.memory || "";
    } catch (error) {
      console.error(
        "Memory loading failed:",
        error.response?.data || error.message
      );
    }

    // Ask AI to respond
    const result = await talkToRexi(
      message,
      savedMemory,
      fromAngi
    );

    const reply =
      typeof result.reply === "string" && result.reply.trim()
        ? result.reply.trim()
        : "OOPS, MY BRAIN JUST SKIPPED A BEAT 😭";

    const updatedMemory =
      typeof result.memory === "string"
        ? result.memory.trim()
        : savedMemory;

    // Save updated memory permanently
    if (updatedMemory && updatedMemory !== savedMemory) {
      try {
        await saveMemory(
          senderId,
          channelId,
          updatedMemory
        );

        console.log("Memory saved for:", senderId);
      } catch (error) {
        console.error(
          "Memory saving failed:",
          error.response?.data || error.message
        );
      }
    }

    // Send AI response
    await sendMagmaMessage(channelId, reply);

    console.log("Rexi replied:", reply);

  } catch (error) {
    console.error(
      "Rexi processing failed:",
      error.response?.data || error.message
    );

    try {
      await sendMagmaMessage(
        channelId,
        "MY BRAIN JUST TRIPPED 😭 Give me another moment!"
      );
    } catch (sendError) {
      console.error(
        "Could not send fallback:",
        sendError.response?.data || sendError.message
      );
    }
  }
}

// =====================================
// MAGMA WEBHOOK
// =====================================

app.post("/webhook", (req, res) => {
  const body = req.body || {};

  console.log("MAGMA RECEIVED:", body);

  if (body.kind !== "message" || body.test) {
    return res.sendStatus(200);
  }

  const message = String(body.text || "").trim();

  const senderId = String(
    body.user_id || body.user?.id || ""
  ).trim();

  const channelValue =
    body.channel_id ||
    body.channel?.id ||
    body.channel;

  const channelId = String(channelValue || "").trim();

  if (!message || !senderId || !channelId) {
    console.log("Skipped: missing message, sender or channel.");
    return res.sendStatus(200);
  }

  // Ignore Rexi's own messages
  if (
    REXI_BOT_ID &&
    senderId === String(REXI_BOT_ID).trim()
  ) {
    return res.sendStatus(200);
  }

  // Identify Angi
  const fromAngi =
    Boolean(ANGI_BOT_ID) &&
    senderId === String(ANGI_BOT_ID).trim();

  // Check message and mention metadata
  const mentionData = JSON.stringify(
    body.mentions || []
  );

  const mentioned =
    Boolean(REXI_BOT_ID) &&
    (
      message.includes(REXI_BOT_ID) ||
      mentionData.includes(REXI_BOT_ID)
    );

  console.log("Message:", message);
  console.log("Sender:", senderId);
  console.log("From Angi:", fromAngi);
  console.log("Rexi mentioned:", mentioned);

  // Only respond when directly mentioned
  if (!mentioned) {
    return res.sendStatus(200);
  }

  // Prevent endless Angi/Rexi bot conversations
  if (fromAngi) {
    const now = Date.now();
    const lastReply = lastAngiReply.get(channelId) || 0;

    if (now - lastReply < 12000) {
      console.log("Angi cooldown activated.");
      return res.sendStatus(200);
    }

    lastAngiReply.set(channelId, now);
  }

  // Acknowledge webhook before processing AI
  res.sendStatus(200);

  processMessage(
    message,
    senderId,
    channelId,
    fromAngi
  ).catch(error => {
    console.error("Unexpected error:", error.message);
  });
});

// =====================================
// START REXI
// =====================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("================================");
  console.log("REXI IS ONLINE!! 💙");
  console.log("AI model:", OPENAI_MODEL);
  console.log(
    "OpenAI:",
    OPENAI_API_KEY ? "Connected key found" : "MISSING KEY"
  );
  console.log(
    "Supabase:",
    SUPABASE_URL && SUPABASE_SECRET
      ? "Connected settings found"
      : "MISSING SETTINGS"
  );
  console.log("================================");
});
