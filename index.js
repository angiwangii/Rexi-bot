
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const rexiBotId = process.env.REXI_BOT_ID;
const angiBotId = process.env.ANGI_BOT_ID;
const token = process.env.MAGMA_WEBHOOK_TOKEN;

app.get("/", (req, res) => {
  res.send("Rexi is online!");
});

function chooseReply(message, fromAngi) {
  const text = message.toLowerCase();

  if (fromAngi) {
    const replies = [
      "ANGIII!! Hiii bestieee!",
      "Angiiii, what are you up to?",
      "There's my favorite girl!",
      "Hehe, you know I'm always here!"
    ];

    return replies[Math.floor(Math.random() * replies.length)];
  }

  if (text.includes("hello") || text.includes("hi")) {
    return "Hiiii!! How are youuu?";
  }

  if (text.includes("how are you")) {
    return "I'm doing gooddd! What about you?";
  }

  if (text.includes("thank")) {
    return "Of courseee! Anytime!";
  }

  const replies = [
    "Hehe, tell me more!",
    "Ooo really? Tell me everything!",
    "I'm listeninggg!",
    "Wait, that's actually interesting!",
    "Hiii! What are we talking about?"
  ];

  return replies[Math.floor(Math.random() * replies.length)];
}

app.post("/webhook", async (req, res) => {
  const body = req.body;

  console.log("MAGMA RECEIVED:", body);

  if (body.kind !== "message" || body.test) {
    return res.sendStatus(200);
  }

  const message = body.text || "";

  const fromAngi =
    String(body.user_id).trim() === String(angiBotId).trim();

  const mentioned =
    Boolean(rexiBotId) && message.includes(rexiBotId.trim());

  console.log("Message:", message);
  console.log("From Angi:", fromAngi);
  console.log("Rexi mentioned:", mentioned);

  if (!fromAngi && !mentioned) {
    return res.sendStatus(200);
  }

  const reply = chooseReply(message, fromAngi);

  res.sendStatus(200);

  try {
    await axios.post(
      `https://magma.com/api/hooks/chat/${token}`,
      {
        channel: body.channel,
        text: reply
      }
    );

    console.log("Rexi replied:", reply);
  } catch (error) {
    console.error(
      "Rexi reply failed:",
      error.response?.data || error.message
    );
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Rexi is running on port ${PORT}`);
});
