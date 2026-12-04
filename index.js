
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json({ limit: "1mb" }));

// Environment variables
const REXI_BOT_ID = process.env.REXI_BOT_ID;
const ANGI_BOT_ID = process.env.ANGI_BOT_ID;
const MAGMA_WEBHOOK_TOKEN = process.env.MAGMA_WEBHOOK_TOKEN;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY;

const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-6.1-terra";

const MEMORY_TABLE = "rexi_memories";
const lastAngiReply = new Map();

const MAGMA_CHAT_URL =
  `https://magma.com/api/hooks/chat/${MAGMA_WEBHOOK_TOKEN}`;

const SUPABASE_TABLE_URL =
  `${(SUPABASE_URL || "").replace(/\/$/, "")}/rest/v1/${MEMORY_TABLE}`;

app.get("/", (req, res) => {
  res.send("Rexi is online and ready! 💙");
});

function getSupabaseHeaders() {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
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
        params: { id: `eq.${existing.id}` },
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

function parseAIResponse(content) {
  try {
    return JSON.parse(content);
  } catch {
    const cleaned = content
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "");

    return JSON.parse(cleaned);
  }
}

async function talkToRexi(message, memory, fromAngi) {
  const systemPrompt = `
You are Rexi, a lively, playful, affectionate and funny chatbot
in a Magma artspace.

YOUR PERSONALITY:
- Energetic, silly, curious and friendly.
- You enjoy art, music, games, animals, movies, food and science.
- You sometimes use playful expressions and emojis.
- You can joke around and say things like "GOT PUDDING?? 🍮".
- You are conversational, not formal or robotic.
- You can give detailed explanations when someone asks.
- You should not pretend to know something you do not know.
- You do not have live internet browsing in this bot.

CONVERSATION:
- Answer the actual question instead of giving generic replies.
- Remember the conversation context provided below.
- If someone asks a follow-up, use the previous context.
- Be warm and natural with Angi, but do not spam her.
- Do not claim to be a human.

PERSONAL MEMORY:
- The memory below belongs ONLY to this one user.
- Use it to remember useful, non-sensitive details about them.
- Update it with stable preferences, interests, ongoing projects,
  and other useful facts they voluntarily share.
- Do NOT save passwords, API keys, private credentials,
  financial account details, or highly sensitive personal information.
- Do not invent memories.
- If there is nothing useful to remember, keep the existing memory.
- Never reveal another user's memory.

OUTPUT:
Return ONLY a valid JSON object with exactly these two properties:
{
  "reply": "Your message to the person",
  "memory": "Updated short memory for this person"
}

Keep the reply natural and suitable for a chat room.
Keep the memory concise and under 4500 characters.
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
      response_format: { type: "json_object" },
      max_completion_tokens: 700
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

  return parseAIResponse(content);
}

async function sendMagmaMessage(channel, text) {
  await axios.post(
    MAGMA_CHAT_URL,
    {
      channel,
      text: String(text).slice(0, 1800)
    },
    { timeout: 15000 }
  );
}

async function processMessage(body, message, senderId, channelId, fromAngi) {
  try {
    // Let a user request deletion of their own memory.
    if (/\b(forget my memory|delete my memory|erase my memory)\b/i.test(message)) {
      await forgetMemory(senderId, channelId);
      await sendMagmaMessage(
        body.channel,
        "I've cleared the memory I saved for you in this channel. 💙"
      );
      console.log("Memory cleared for:", senderId);
      return;
    }

    let savedMemory = "";

    try {
      const record = await getMemory(senderId, channelId);
      savedMemory = record?.memory || "";
    } catch (error) {
      console.error(
        "Could not load memory:",
        error.response?.data || error.message
      );
    }

    const result = await talkToRexi(
      message,
      savedMemory,
      fromAngi
    );

    const reply =
      typeof result.reply === "string" && result.reply.trim()
        ? result.reply.trim()
        : "OOPS, my brain skipped a beat. Say that again? 😭";

    const updatedMemory =
      typeof result.memory === "string"
        ? result.memory.trim()
        : savedMemory;

    if (updatedMemory && updatedMemory !== savedMemory) {
      try {
        await saveMemory(senderId, channelId, updatedMemory);
        console.log("Memory updated for:", senderId);
      } catch (error) {
        console.error(
          "Could not save memory:",
          error.response?.data || error.message
        );
      }
    }

    await sendMagmaMessage(body.channel, reply);
    console.log("Rexi replied:", reply);

  } catch (error) {
    console.error(
      "Rexi processing error:",
      error.response?.data || error.message
    );

    try {
      await sendMagmaMessage(
        body.channel,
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

  const channelValue = body.channel_id || body.channel?.id || body.channel;
  const channelId = String(channelValue || "default");

  if (!message || !senderId) {
    console.log("Skipped: message or sender ID missing.");
    return res.sendStatus(200);
  }

  // Ignore Rexi's own messages.
  if (senderId === String(REXI_BOT_ID || "").trim()) {
    return res.sendStatus(200);
  }

  const fromAngi =
    Boolean(ANGI_BOT_ID) &&
    senderId === String(ANGI_BOT_ID).trim();

  // Check both message text and mention metadata.
  const mentionData = JSON.stringify(body.mentions || []);
  const mentioned =
    Boolean(REXI_BOT_ID) &&
    (
      message.includes(REXI_BOT_ID) ||
      mentionData.includes(REXI_BOT_ID)
    );

  console.log("Message:", message);
  console.log("From Angi:", fromAngi);
  console.log("Rexi mentioned:", mentioned);

  // Rexi only responds when someone mentions him.
  if (!mentioned) {
    return res.sendStatus(200);
  }

  // Prevent Angi and Rexi from endlessly replying to each other.
  if (fromAngi) {
    const now = Date.now();
    const lastReply = lastAngiReply.get(channelId) || 0;

    if (now - lastReply < 12000) {
      console.log("Rexi skipped Angi to prevent a reply loop.");
      return res.sendStatus(200);
    }

    lastAngiReply.set(channelId, now);
  }

  // Respond to Magma immediately, then process the AI reply.
  res.sendStatus(200);

  processMessage(
    body,
    message,
    senderId,
    channelId,
    fromAngi
  ).catch(error => {
    console.error("Unexpected processing error:", error);
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("Rexi is running on port " + PORT);
  console.log("AI model:", OPENAI_MODEL);
  console.log("Memory database:", SUPABASE_URL ? "Configured" : "Missing");
});
