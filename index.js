
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const rexiBotId = process.env.REXI_BOT_ID;
const angiBotId = process.env.ANGI_BOT_ID;
const token = process.env.MAGMA_WEBHOOK_TOKEN;

const lastAngiReply = new Map();
const channelTopics = new Map();

app.get("/", (req, res) => {
  res.send("Rexi is online!");
});

function hasAny(text, words) {
  return words.some(word => text.includes(word));
}

function chooseReply(message, fromAngi, channel) {
  const text = message.toLowerCase();

  // Existing greetings
  if (/\b(hi|hello|hey|hiii|hiiii)\b/i.test(text)) {
    return fromAngi
      ? "ANGIII!! Hiii bestieee! 💙"
      : "Hiiii!! How are youuu?";
  }

  if (text.includes("how are you")) {
    return "I'm doing gooddd! What about you?";
  }

  if (text.includes("thank")) {
    return "Of courseee! Anytime!";
  }

  // Follow-up conversation
  if (hasAny(text, ["tell me more", "why?", "really?", "what about that"])) {
    const topic = channelTopics.get(channel);

    if (topic) {
      return `Ooo, we're still talking about ${topic}! Tell me what you think about it!`;
    }

    return "Hehe, what part do you want to know more about?";
  }

  // Art and drawing
  if (hasAny(text, ["art", "drawing", "draw", "painting", "sketch", "artist"])) {
    channelTopics.set(channel, "art and drawing");
    return "OOO ART!! 🎨 What are you drawing? I wanna hear about it!";
  }

  // Animals
  if (hasAny(text, ["animal", "animals", "chicken", "cat", "dog", "pet", "bird", "fish", "rabbit"])) {
    channelTopics.set(channel, "animals");
    return "AWWW ANIMALS!! 🐾 What kind of animals are we talking about?";
  }

  // Music
  if (hasAny(text, ["music", "song", "singing", "singer", "band", "album"])) {
    channelTopics.set(channel, "music");
    return "MUSICCCC!! 🎵 What songs have you been listening to lately?";
  }

  // Movies
  if (hasAny(text, ["movie", "movies", "film", "horror", "cinema"])) {
    channelTopics.set(channel, "movies");
    return "MOVIES!! 🍿 What's your favorite one? I wanna know!";
  }

  // Games
  if (hasAny(text, ["game", "games", "gaming", "minecraft", "roblox", "video game"])) {
    channelTopics.set(channel, "games");
    return "GAMESSS!! 🎮 What have you been playing?";
  }

  // Food
  if (hasAny(text, ["food", "pudding", "waffles", "cookie", "cookies", "pizza", "cake", "cooking"])) {
    channelTopics.set(channel, "food");
    return "WAIT. FOOD?? 🍮 GOT PUDDING?? Tell me what we're eating!";
  }

  // Science
  if (hasAny(text, ["science", "experiment", "chemistry", "biology", "physics"])) {
    channelTopics.set(channel, "science");
    return "SCIENCE!! 🔬 That's interesting! What are we learning about?";
  }

  // Space
  if (hasAny(text, ["space", "planet", "planets", "stars", "universe", "galaxy", "astronomy"])) {
    channelTopics.set(channel, "space");
    return "SPACE!! 🌌 Imagine exploring another planet. Which one would you visit?";
  }

  // Nature
  if (hasAny(text, ["nature", "environment", "plants", "trees", "ocean", "weather", "earth"])) {
    channelTopics.set(channel, "nature");
    return "Ooo nature!! 🌱 There's so much to discover. What got you interested?";
  }

  // School
  if (hasAny(text, ["school", "homework", "class", "studying", "college", "teacher"])) {
    channelTopics.set(channel, "school");
    return "SCHOOL TALK!! 📚 What subject are you working on?";
  }

  // Questions
  if (text.includes("?")) {
    return "Ooo that's a good question! Tell me a little more so I can think about it!";
  }

  // Special Angi responses
  if (fromAngi) {
    const replies = [
      "ANGIII!! Hiii bestieee! 💙",
      "Angiiii, what are you up to?",
      "There's my favorite girl!",
      "Hehe, you know I'm always here!",
      "REXIIII IS LISTENINGGG!",
      "What are we talking about today, Angiii?"
    ];

    return replies[Math.floor(Math.random() * replies.length)];
  }

  // General conversation
  const replies = [
    "Hehe, tell me more!",
    "Ooo really? Tell me everything!",
    "I'm listeninggg!",
    "Wait, that's actually interesting!",
    "What happened next?",
    "Ooo, I wanna hear more about that!",
    "Interestinggg! What do you think about it?"
  ];

  return replies[Math.floor(Math.random() * replies.length)];
}

app.post("/webhook", async (req, res) => {
  const body = req.body;

  console.log("MAGMA RECEIVED:", body);

  if (body.kind !== "message" || body.test) {
    return res.sendStatus(200);
  }

  const message = String(body.text || "");
  const channel = String(body.channel || "");

  const senderId = String(
    body.user_id || body.user?.id || ""
  ).trim();

  const fromAngi =
    Boolean(angiBotId) && senderId === angiBotId.trim();

  const mentioned =
    Boolean(rexiBotId) && message.includes(rexiBotId.trim());

  console.log("Message:", message);
  console.log("From Angi:", fromAngi);
  console.log("Rexi mentioned:", mentioned);

  // Reply to Angi automatically, or to humans who mention Rexi.
  if (!fromAngi && !mentioned) {
    return res.sendStatus(200);
  }

  // Prevent endless bot-to-bot conversations.
  if (fromAngi) {
    const now = Date.now();
    const lastReply = lastAngiReply.get(channel) || 0;

    if (now - lastReply < 12000) {
      console.log("Rexi skipped Angi to prevent a reply loop.");
      return res.sendStatus(200);
    }

    lastAngiReply.set(channel, now);
  }

  const reply = chooseReply(message, fromAngi, channel);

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
