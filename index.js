
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

const BOT_ID = process.env.REXI_BOT_ID;
const ANGI_BOT_ID = process.env.ANGI_BOT_ID;
const MAGMA_WEBHOOK_TOKEN = process.env.MAGMA_WEBHOOK_TOKEN;

const CHAT_URL = `https://magma.com/api/hooks/chat/${MAGMA_WEBHOOK_TOKEN}`;

const conversations = new Map();
const SESSION_TIME = 15 * 60 * 1000;

// Rexi's personality
const personality = {
  greetings: [
    "HEYYYY!! What's happening? 😭",
    "Oh look who's here.",
    "HELLOOOO. I was totally not doing anything suspicious.",
    "Hey hey! Tell me everything.",
    "Well, well, well. Who do we have here?"
  ],

  jokes: [
    "Why did the computer get cold? It left its Windows open. 😭",
    "I tried to make a belt out of watches. It was a waist of time.",
    "What do you call a sleeping dinosaur? A dino-snore.",
    "I'm reading a book about anti-gravity. I can't put it down."
  ],

  bored: [
    "Bored already? We need to cause some harmless chaos.",
    "Let's do something. I refuse to sit here doing nothing.",
    "I have several questionable ideas.",
    "We could play a game. Or start a very unnecessary argument."
  ],

  happy: [
    "THAT'S ACTUALLY SO GOOD!!",
    "Wait, I'm happy for you!!",
    "Look at you winning at life.",
    "I LOVE THAT FOR YOU."
  ],

  sad: [
    "Aw. Do you want to talk about it?",
    "I'm listening. Tell me what's going on.",
    "That's rough. You don't have to pretend you're okay.",
    "I'm here. Take your time."
  ],

  default: [
    "WAIT, tell me more.",
    "Okay, I'm listening.",
    "That's interesting. What happened next?",
    "I have questions. Many questions.",
    "HELP, I wasn't expecting that.",
    "Go on. I'm curious.",
    "And what do YOU think about it?",
    "I need the full story."
  ]
};

function random(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function clean(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\w\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function has(text, words) {
  return words.some(word => text.includes(word));
}

function getConversation(key) {
  let data = conversations.get(key);

  if (!data) {
    data = {
      lastActive: Date.now(),
      topic: "",
      game: "",
      lastQuestion: "",
      lastReply: ""
    };
  }

  data.lastActive = Date.now();
  conversations.set(key, data);

  return data;
}

function wouldYouRather(data) {
  const questions = [
    ["Would you rather be able to fly or become invisible?", "fly", "become invisible"],
    ["Would you rather live underwater or in outer space?", "live underwater", "live in space"],
    ["Would you rather have unlimited money or unlimited free time?", "unlimited money", "unlimited free time"],
    ["Would you rather have a pet dragon or a pet dinosaur?", "pet dragon", "pet dinosaur"],
    ["Would you rather never sleep again or never eat again?", "never sleep", "never eat"],
    ["Would you rather read minds or see the future?", "read minds", "see the future"],
    ["Would you rather live in a mansion with 100 cats or a tiny house with 100 dogs?", "100 cats", "100 dogs"],
    ["Would you rather travel to the past or the future?", "the past", "the future"],
    ["Would you rather have pudding for every meal or pizza for every meal?", "pudding", "pizza"],
    ["Would you rather be famous or completely anonymous?", "be famous", "be anonymous"]
  ];

  let question;

  do {
    question = random(questions);
  } while (question[0] === data.lastQuestion && questions.length > 1);

  data.lastQuestion = question[0];
  data.topic = "would you rather";
  data.game = "wyr";

  return question[0] + "\n\nOption 1: " + question[1] +
    "\nOption 2: " + question[2];
}

function answer(message, data) {
  const text = clean(message);

  // Follow-up messages
  if (has(text, ["tell me more", "go on", "continue", "explain more"])) {
    if (data.topic === "would you rather") {
      return "I want to hear YOUR reasoning first. Which option would you choose? 👀";
    }

    return "Okay, let's dig deeper. What part do you want to know more about?";
  }

  if (has(text, ["another one", "next question", "give me another", "next one"])) {
    if (data.game === "wyr") return wouldYouRather(data);
    if (data.game === "riddle") return riddle(data);
    if (data.game === "trivia") return trivia(data);
    return "Another one of what? 😭 Remind me what we were doing!";
  }

  // Would You Rather game
  if (
    has(text, ["would you rather", "play would you rather", "rather game"]) &&
    !has(text, ["option 1", "option 2"])
  ) {
    return wouldYouRather(data);
  }

  if (data.game === "wyr") {
    if (has(text, ["option 1", "first one", "first option", "number 1"])) {
      return random([
        "Interesting choice! Why that one? 👀",
        "Okayyy, I see you. Explain your reasoning.",
        "I might have picked that too. Maybe.",
        "Fair enough! Ready for another one?"
      ]);
    }

    if (has(text, ["option 2", "second one", "second option", "number 2"])) {
      return random([
        "YOU CHOSE THAT?! Explain yourself. 😭",
        "Interesting. I wasn't expecting that answer.",
        "Okay, I respect your decision. Mostly.",
        "That's a bold choice. Why?"
      ]);
    }
  }

  if (has(text, ["let's stop", "stop the game", "end the game", "quit"])) {
    data.game = "";
    data.topic = "";
    return "Game over! That was fun. What should we do now?";
  }

  // Riddles
  if (has(text, ["play riddles", "tell me a riddle", "riddle game"])) {
    data.game = "riddle";
    data.topic = "riddle";
    return riddle(data);
  }

  // Trivia
  if (has(text, ["play trivia", "trivia game", "quiz me"])) {
    data.game = "trivia";
    data.topic = "trivia";
    return trivia(data);
  }

  if (data.game === "riddle") {
    const riddles = [
      "What has keys but can't open locks? A piano!",
      "What gets wetter the more it dries? A towel!",
      "What has a face and two hands but no arms or legs? A clock!"
    ];

    if (has(text, ["hint", "help"])) {
      return "Hmmm... think about something you might find in a house. 👀";
    }

    if (has(text, ["answer", "give up", "i don't know"])) {
      data.game = "";
      return "The answer was one of my riddles! 😭 Want to try another?";
    }

    return "Interesting guess! " + random([
      "Want to try again?",
      "Think about it a little more!",
      "You're getting warmer... maybe."
    ]);
  }

  if (data.game === "trivia") {
    if (has(text, ["stop", "quit", "give up"])) {
      data.game = "";
      return "Quiz over! You survived. 🎉";
    }

    return "Interesting answer! Want me to reveal the answer or give you another question?";
  }

  // Greetings
  if (has(text, ["hello", "hi", "hey", "hii", "heyyy", "good morning"])) {
    return random(personality.greetings);
  }

  // Feelings
  if (has(text, ["i am sad", "i'm sad", "i feel sad", "upset", "depressed"])) {
    data.topic = "feelings";
    return random(personality.sad);
  }

  if (has(text, ["i am happy", "i'm happy", "excited", "i got it", "i did it"])) {
    return random(personality.happy);
  }

  if (has(text, ["bored", "nothing to do", "entertain me"])) {
    return random(personality.bored) +
      "\n\nWant to play Would You Rather, trivia, or riddles?";
  }

  // Questions about Rexi
  if (has(text, ["who are you", "what are you"])) {
    return "I'm Rexi! Your local source of chaos, questionable opinions, and unnecessary commentary.";
  }

  if (has(text, ["how are you", "how are you doing", "what's up"])) {
    return random([
      "I'm doing great! What about you?",
      "Wonderful. Slightly chaotic, but wonderful.",
      "I'm alive in the digital sense. How are YOU?"
    ]);
  }

  if (has(text, ["what are you doing", "wyd", "what you doing"])) {
    return random([
      "Talking to you, obviously.",
      "Planning my next act of digital mischief.",
      "Waiting for someone to entertain me. Oh, that's you.",
      "Thinking about pudding. 🍮"
    ]);
  }

  // Conversation about interests
  if (has(text, ["art", "drawing", "painting", "sketch"])) {
    data.topic = "art";
    return random([
      "Ooooh, what are you drawing?",
      "Art time! What kind of style do you like?",
      "I love hearing about people's artwork. Tell me about yours!"
    ]);
  }

  if (has(text, ["music", "song", "singing", "artist"])) {
    data.topic = "music";
    return random([
      "What kind of music do you listen to?",
      "Tell me your favorite artist. I'm curious.",
      "What's a song you could listen to forever?"
    ]);
  }

  if (has(text, ["animal", "dog", "cat", "chicken", "pet"])) {
    data.topic = "animals";
    return random([
      "Animals are amazing. What's your favorite?",
      "If I could have a pet, I'd probably choose something ridiculous.",
      "Tell me about your pets!"
    ]);
  }

  if (has(text, ["food", "hungry", "eat", "pudding", "pizza"])) {
    data.topic = "food";
    return random([
      "FOOD. Now we're talking.",
      "I vote pudding. 🍮",
      "What's your favorite thing to eat?",
      "If I could eat, I'd probably be unstoppable."
    ]);
  }

  if (has(text, ["movie", "film", "watch", "series", "show"])) {
    data.topic = "movies";
    return random([
      "What's your favorite movie?",
      "I'm always interested in a good movie recommendation.",
      "Horror, comedy, romance, or something else?"
    ]);
  }

  if (has(text, ["roblox", "game", "gaming", "video game"])) {
    data.topic = "games";
    return random([
      "What games have you been playing lately?",
      "Tell me your favorite game!",
      "If I could play games, I'd probably be extremely competitive."
    ]);
  }

  // Thanks and goodbye
  if (has(text, ["thank you", "thanks", "ty"])) {
    return random([
      "Of course! You're welcome!",
      "Anytime!",
      "Don't mention it. I'm amazing like that. 😌"
    ]);
  }

  if (has(text, ["bye", "goodbye", "gotta go", "see you"])) {
    data.game = "";
    return random([
      "BYEEE! Come back soon!",
      "See you later! Don't miss me too much.",
      "Farewell, human. 😭"
    ]);
  }

  // Yes/no responses
  if (has(text, ["yes", "yeah", "yep", "sure"])) {
    return random([
      "Okayyy! Tell me more.",
      "I like that answer.",
      "Excellent. What happens next?"
    ]);
  }

  if (has(text, ["no", "nope", "nah"])) {
    return random([
      "Ouch. Rejected.",
      "Okay, fair enough.",
      "You're difficult to convince, aren't you? 😭"
    ]);
  }

  // Questions
  if (text.includes("?")) {
    return random([
      "That's a good question. What do you think?",
      "Hmm. Let me think about that.",
      "I have a few thoughts about that. Tell me what you already know.",
      "Interesting question! Can you give me a little more context?"
    ]);
  }

  // Follow-up conversation
  if (data.topic) {
    return random([
      "Wait, tell me more about that.",
      "I want to hear the rest!",
      "And then what happened?",
      "What made you think of that?",
      "I see! What do you think about it?"
    ]);
  }

  return random(personality.default);
}

function riddle(data) {
  const questions = [
    "What has keys but can't open locks?",
    "What gets wetter the more it dries?",
    "What has a face and two hands but no arms or legs?",
    "What has many teeth but cannot bite?"
  ];

  const answers = [
    "A piano!",
    "A towel!",
    "A clock!",
    "A comb!"
  ];

  let index = Math.floor(Math.random() * questions.length);

  data.lastQuestion = questions[index];
  data.topic = "riddle";
  data.game = "riddle";

  return questions[index];
}

function trivia(data) {
  const questions = [
    "What planet is known as the Red Planet? (Mars, Venus, or Jupiter?)",
    "How many legs does a spider have? (6, 8, or 10?)",
    "What is the largest ocean on Earth? (Atlantic, Pacific, or Indian?)",
    "What gas do plants absorb from the atmosphere? (Oxygen, nitrogen, or carbon dioxide?)"
  ];

  data.lastQuestion = random(questions);
  return data.lastQuestion;
}

async function sendMessage(channel, message) {
  if (!MAGMA_WEBHOOK_TOKEN) {
    console.error("Missing MAGMA_WEBHOOK_TOKEN environment variable.");
    return;
  }

  await axios.post(CHAT_URL, {
    channel: channel,
    text: message
  });
}

app.get("/", (req, res) => {
  res.send("Rexi is awake and ready to talk!");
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

    const fromRexi = senderId === REXI_BOT_ID;
    const fromAngi = senderId === ANGI_BOT_ID;

    // Never respond to Rexi's own messages
    if (fromRexi) return;

    const text = clean(message);
    const mentionsRexi =
      text.includes("rexi") ||
      text.includes("rex");

    const key = `${channel}:${senderId}`;
    const existing = conversations.get(key);

    // Forget old temporary conversations
    if (
      existing &&
      Date.now() - existing.lastActive > SESSION_TIME
    ) {
      conversations.delete(key);
    }

    const active = conversations.has(key);

    // Start a conversation when Rexi is mentioned.
    // Continue it for 15 minutes without another mention.
    if (!mentionsRexi && !active) return;

    const data = getConversation(key);

    // Remove Rexi's name from the actual message
    const userMessage = message
      .replace(/rexi/gi, "")
      .replace(/rex/gi, "")
      .trim();

    const reply = answer(userMessage || message, data);

    console.log("Incoming:", message);
    console.log("Sender:", senderId);
    console.log("From Angi:", fromAngi);
    console.log("Reply:", reply);

    await sendMessage(channel, reply);

    data.lastReply = reply;
    data.lastActive = Date.now();

  } catch (error) {
    console.error(
      "Webhook error:",
      error.response?.data || error.message
    );
  }
});

// Clear old temporary conversations every 5 minutes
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
