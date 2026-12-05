
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const BOT_ID = process.env.REXI_BOT_ID;
const TOKEN = process.env.MAGMA_WEBHOOK_TOKEN;

const CHAT_URL = `https://magma.com/api/hooks/chat/${TOKEN}`;

const conversations = new Map();
const SESSION_TIME = 15 * 60 * 1000;

// ------------------------------
// BASIC HELPERS
// ------------------------------

function random(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function clean(message) {
  return String(message || "")
    .toLowerCase()
    .replace(/[^\w\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ------------------------------
// RECOGNIZE HELP QUESTIONS
// ------------------------------

function isAskingWhatRexiCanDo(message) {
  const text = clean(message);

  const patterns = [
    /\bwhat can (?:you|u|this bot|the bot|rex|rexi|this chatbot|this ai) do\b/,
    /\bwhat could (?:you|this bot|the bot|rex|rexi) do\b/,
    /\bwhat does (?:this bot|the bot|rex|rexi|it) do\b/,
    /\bwhat do you do\b/,
    /\bwhat are you capable of\b/,
    /\bwhat can i ask (?:you|rex|rexi|this bot)\b/,
    /\bwhat questions can (?:you|rex|rexi|this bot) answer\b/,
    /\bwhat can (?:you|rex|rexi|this bot) help me with\b/,
    /\bwhat are your (?:features|functions|abilities|capabilities)\b/,
    /\bwhat features do you have\b/,
    /\bwhat are you useful for\b/,
    /\bwhat is your purpose\b/,
    /\bhow do i use (?:you|this bot|rex|rexi)\b/,
    /\bhow does (?:this bot|the bot|rex|rexi) work\b/,
    /\btell me what you can do\b/,
    /\btell me about your abilities\b/,
    /\bshow me your (?:features|abilities|commands)\b/,
    /\blist your (?:features|abilities|commands)\b/,
    /\bwhat commands do you have\b/,
    /\bwhat can this thing do\b/,
    /\bwhat can this chatbot do\b/,
    /\bwhat can this ai do\b/,
    /\bwhat can i do with you\b/,
    /\bintroduce yourself\b/,
    /\bwho are you\b/,
    /\bhelp me use you\b/,
    /\bhelp menu\b/,
    /\bshow help\b/,
    /\bwhat do you know\b/,
    /\bwhat topics do you know about\b/,
    /\bwhat subjects can you talk about\b/,
    /\bwhat can rex help with\b/,
    /\bwhat can rexi help with\b/,
    /\bwhat does rex do\b/
  ];

  if (patterns.some(pattern => pattern.test(text))) {
    return true;
  }

  // More flexible wording
  const mentionsAbility =
    /\b(can|could|able|capable|features|functions|abilities|commands)\b/.test(text);

  const mentionsBot =
    /\b(you|your|bot|chatbot|ai|rex|rexi)\b/.test(text);

  const asksAboutActions =
    /\b(do|does|help|answer|offer|provide|know|perform)\b/.test(text);

  return mentionsAbility && mentionsBot && asksAboutActions;
}

// ------------------------------
// REXI INTRODUCTION
// ------------------------------

function getRexiIntroduction() {
  return `Hello! I'm Rexi. I'm a bot in this artspace, and you can ask me anything!

Here are some things I can respond to:

GENERAL CONVERSATION
- Greetings and everyday conversations
- Questions about myself
- Opinions, advice, and recommendations
- Follow-up questions and casual conversations
- Jokes and interesting facts

GAMES
- Would You Rather
- Riddles
- Trivia questions
- 20 Questions
- Guessing games
- Random challenges

KNOWLEDGE AND QUESTIONS
- Animals and pets
- Science and biology
- Space and astronomy
- Nature and the environment
- History and geography
- School subjects and mathematics
- Technology

ENTERTAINMENT
- Movies and television shows
- Music and artists
- Roblox and video games
- Food and recipes

ART
- Drawing ideas
- Art styles and techniques
- Creative inspiration
- Art-related questions

OTHER FUN FEATURES
- Compatibility and match percentages
- Fortune telling
- Random facts
- Nicknames
- Opinions and recommendations

You can ask me questions in your own words. You don't have to use specific commands every time!

I'm always happy to chat.`;
}

// ------------------------------
// GAMES
// ------------------------------

function wouldYouRather(data) {
  const questions = [
    "Would you rather be able to fly or become invisible?",
    "Would you rather live underwater or in outer space?",
    "Would you rather have unlimited money or unlimited free time?",
    "Would you rather have a pet dragon or a pet dinosaur?",
    "Would you rather never sleep again or never eat again?",
    "Would you rather read minds or see the future?",
    "Would you rather live in a mansion with 100 cats or a tiny house with 100 dogs?",
    "Would you rather travel to the past or the future?",
    "Would you rather have pudding for every meal or pizza for every meal?",
    "Would you rather be famous or completely anonymous?"
  ];

  let question;

  do {
    question = random(questions);
  } while (
    question === data.lastQuestion &&
    questions.length > 1
  );

  data.lastQuestion = question;
  data.game = "wyr";

  return question + "\n\nChoose option 1 or option 2!";
}

const riddles = [
  {
    question: "What has keys but can't open locks?",
    answer: "a piano"
  },
  {
    question: "What gets wetter the more it dries?",
    answer: "a towel"
  },
  {
    question: "What has a face and two hands but no arms or legs?",
    answer: "a clock"
  },
  {
    question: "What has many teeth but cannot bite?",
    answer: "a comb"
  }
];

const triviaQuestions = [
  {
    question: "What planet is known as the Red Planet?",
    answer: "mars"
  },
  {
    question: "How many legs does a spider have?",
    answer: "8"
  },
  {
    question: "What is the largest ocean on Earth?",
    answer: "pacific"
  },
  {
    question: "What gas do plants absorb from the atmosphere?",
    answer: "carbon dioxide"
  }
];

function startRiddle(data) {
  const item = random(riddles);
  data.game = "riddle";
  data.gameAnswer = item.answer;
  return item.question;
}

function startTrivia(data) {
  const item = random(triviaQuestions);
  data.game = "trivia";
  data.gameAnswer = item.answer;
  return item.question;
}

// ------------------------------
// MAIN CONVERSATION
// ------------------------------

function getReply(message, data) {
  const text = clean(message);

  // Help and introduction
  if (isAskingWhatRexiCanDo(message)) {
    data.game = "";
    return getRexiIntroduction();
  }

  // End games
  if (
    text.includes("stop the game") ||
    text.includes("end the game") ||
    text.includes("quit game")
  ) {
    data.game = "";
    return "Game over! What should we do now?";
  }

  // Would You Rather
  if (
    text.includes("would you rather") ||
    text.includes("play rather") ||
    text.includes("rather game")
  ) {
    return wouldYouRather(data);
  }

  if (data.game === "wyr") {
    if (
      text.includes("option 1") ||
      text.includes("first option") ||
      text === "first" ||
      text === "1"
    ) {
      return random([
        "Interesting choice! Why that one?",
        "Okayyy, I see you. Explain your reasoning.",
        "I might have picked that too. Maybe.",
        "Fair enough! Want another question?"
      ]);
    }

    if (
      text.includes("option 2") ||
      text.includes("second option") ||
      text === "second" ||
      text === "2"
    ) {
      return random([
        "YOU CHOSE THAT?! Explain yourself.",
        "Interesting. I wasn't expecting that answer.",
        "Okay, I respect your decision. Mostly.",
        "That's a bold choice. Why?"
      ]);
    }

    if (
      text.includes("another one") ||
      text.includes("next question") ||
      text.includes("give me another") ||
      text === "next"
    ) {
      return wouldYouRather(data);
    }
  }

  // Riddles
  if (
    text.includes("play riddles") ||
    text.includes("tell me a riddle") ||
    text.includes("riddle game")
  ) {
    return startRiddle(data);
  }

  if (data.game === "riddle") {
    if (
      text.includes(data.gameAnswer) &&
      data.gameAnswer
    ) {
      data.game = "";
      return "YOU GOT IT! That's correct. Want another riddle?";
    }

    if (
      text.includes("answer") ||
      text.includes("give up") ||
      text.includes("don't know")
    ) {
      const answer = data.gameAnswer;
      data.game = "";
      return `The answer was ${answer}! Want another one?`;
    }

    if (
      text.includes("another") ||
      text.includes("next")
    ) {
      return startRiddle(data);
    }

    return "Interesting guess! Try again, or ask me for a hint.";
  }

  // Trivia
  if (
    text.includes("play trivia") ||
    text.includes("trivia game") ||
    text.includes("quiz me")
  ) {
    return startTrivia(data);
  }

  if (data.game === "trivia") {
    if (text.includes(data.gameAnswer)) {
      data.game = "";
      return "Correct! You actually know your stuff. Want another question?";
    }

    if (
      text.includes("answer") ||
      text.includes("give up")
    ) {
      const answer = data.gameAnswer;
      data.game = "";
      return `The answer was ${answer}. Want another question?`;
    }

    if (
      text.includes("another") ||
      text.includes("next")
    ) {
      return startTrivia(data);
    }

    return "Not quite! Try again, or ask me for the answer.";
  }

  // Follow-up messages
  if (
    text.includes("tell me more") ||
    text.includes("go on") ||
    text.includes("continue") ||
    text.includes("explain more")
  ) {
    return "Okay, let's dig deeper. What part do you want to know more about?";
  }

  if (
    text.includes("why") ||
    text.includes("how come")
  ) {
    return "Good question. What part are you curious about?";
  }

  // Greetings
  if (
    text === "hi" ||
    text === "hello" ||
    text === "hey" ||
    text === "hii" ||
    text.includes("good morning") ||
    text.includes("good evening")
  ) {
    return random([
      "HEYYYY! What's happening?",
      "Oh look who's here.",
      "HELLO! Tell me everything.",
      "Hey hey! What's going on?"
    ]);
  }

  // Feelings
  if (
    text.includes("i am sad") ||
    text.includes("i'm sad") ||
    text.includes("i feel sad") ||
    text.includes("upset")
  ) {
    return random([
      "Aw. Do you want to talk about it?",
      "I'm listening. Tell me what's going on.",
      "That's rough. You don't have to pretend you're okay.",
      "I'm here. Take your time."
    ]);
  }

  if (
    text.includes("i am happy") ||
    text.includes("i'm happy") ||
    text.includes("excited") ||
    text.includes("i did it")
  ) {
    return random([
      "THAT'S ACTUALLY SO GOOD!",
      "Wait, I'm happy for you!",
      "Look at you winning at life.",
      "I LOVE THAT FOR YOU."
    ]);
  }

  // Boredom
  if (
    text.includes("bored") ||
    text.includes("nothing to do") ||
    text.includes("entertain me")
  ) {
    return random([
      "Bored already? We need some entertainment.",
      "Let's do something. I refuse to sit here doing nothing.",
      "Want to play Would You Rather, trivia, or riddles?",
      "I have several questionable ideas."
    ]);
  }

  // About Rexi
  if (
    text.includes("how are you") ||
    text.includes("how are you doing")
  ) {
    return random([
      "I'm doing great! What about you?",
      "Wonderful. Slightly chaotic, but wonderful.",
      "I'm alive in the digital sense. How are YOU?"
    ]);
  }

  if (
    text.includes("what are you doing") ||
    text === "wyd"
  ) {
    return random([
      "Talking to you, obviously.",
      "Planning my next act of digital mischief.",
      "Thinking about pudding.",
      "Waiting for someone to entertain me."
    ]);
  }

  // Art
  if (
    text.includes("art") ||
    text.includes("drawing") ||
    text.includes("painting") ||
    text.includes("sketch")
  ) {
    return random([
      "Ooooh, what are you drawing?",
      "What kind of art style do you like?",
      "I love hearing about people's artwork. Tell me about yours!",
      "Need some drawing inspiration?"
    ]);
  }

  // Animals
  if (
    text.includes("animal") ||
    text.includes("dog") ||
    text.includes("cat") ||
    text.includes("chicken") ||
    text.includes("pet")
  ) {
    return random([
      "Animals are amazing. What's your favorite?",
      "Tell me about your pets!",
      "If I could have a pet, I'd probably choose something ridiculous."
    ]);
  }

  // Music
  if (
    text.includes("music") ||
    text.includes("song") ||
    text.includes("singing") ||
    text.includes("artist")
  ) {
    return random([
      "What kind of music do you listen to?",
      "Tell me your favorite artist. I'm curious.",
      "What's a song you could listen to forever?"
    ]);
  }

  // Movies
  if (
    text.includes("movie") ||
    text.includes("film") ||
    text.includes("watch") ||
    text.includes("series")
  ) {
    return random([
      "What's your favorite movie?",
      "I'm always interested in a good movie recommendation.",
      "Horror, comedy, romance, or something else?"
    ]);
  }

  // Food
  if (
    text.includes("food") ||
    text.includes("hungry") ||
    text.includes("eat") ||
    text.includes("pudding") ||
    text.includes("pizza")
  ) {
    return random([
      "FOOD. Now we're talking.",
      "I vote pudding.",
      "What's your favorite thing to eat?",
      "If I could eat, I'd probably be unstoppable."
    ]);
  }

  // Games
  if (
    text.includes("roblox") ||
    text.includes("gaming") ||
    text.includes("video game")
  ) {
    return random([
      "What games have you been playing lately?",
      "Tell me your favorite game!",
      "If I could play games, I'd probably be extremely competitive."
    ]);
  }

  // Thanks
  if (
    text.includes("thank you") ||
    text.includes("thanks") ||
    text === "ty"
  ) {
    return random([
      "Of course! You're welcome!",
      "Anytime!",
      "Don't mention it. I'm amazing like that."
    ]);
  }

  // Goodbye
  if (
    text === "bye" ||
    text.includes("goodbye") ||
    text.includes("gotta go") ||
    text.includes("see you")
  ) {
    data.game = "";
    return random([
      "BYEEE! Come back soon!",
      "See you later! Don't miss me too much.",
      "Farewell, human."
    ]);
  }

  // Yes and no
  if (
    text === "yes" ||
    text === "yeah" ||
    text === "yep" ||
    text === "sure"
  ) {
    return random([
      "Okayyy! Tell me more.",
      "I like that answer.",
      "Excellent. What happens next?"
    ]);
  }

  if (
    text === "no" ||
    text === "nope" ||
    text === "nah"
  ) {
    return random([
      "Ouch. Rejected.",
      "Okay, fair enough.",
      "You're difficult to convince, aren't you?"
    ]);
  }

  // General questions
  if (text.includes("?")) {
    return random([
      "That's a good question. What do you think?",
      "Hmm. Let me think about that.",
      "Interesting question! Can you give me a little more context?",
      "I have a few thoughts about that. Tell me what you already know."
    ]);
  }

  // Default conversation
  return random([
    "WAIT, tell me more.",
    "Okay, I'm listening.",
    "That's interesting. What happened next?",
    "I have questions. Many questions.",
    "HELP, I wasn't expecting that.",
    "Go on. I'm curious.",
    "And what do YOU think about it?",
    "What made you think of that?"
  ]);
}

// ------------------------------
// SEND CHAT MESSAGE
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

    // Ignore Rexi's own messages
    if (senderId === BOT_ID) return;

    const key = `${channel}:${senderId}`;
    const existing = conversations.get(key);

    // Expire old conversations
    if (
      existing &&
      Date.now() - existing.lastActive > SESSION_TIME
    ) {
      conversations.delete(key);
    }

    const active = conversations.has(key);

    // Start only when Rexi is mentioned.
    // Continue talking for 15 minutes afterward.
    const mentionsRexi = /\brexi\b|\brex\b/i.test(message);

    if (!mentionsRexi && !active) return;

    const data = conversations.get(key) || {
      lastActive: Date.now(),
      game: "",
      gameAnswer: "",
      lastQuestion: ""
    };

    data.lastActive = Date.now();

    // Remove Rexi's name before processing the message
    const userMessage = message
      .replace(/\brexi\b/gi, "")
      .replace(/\brex\b/gi, "")
      .trim() || message;

    const reply = getReply(userMessage, data);

    conversations.set(key, data);

    console.log("Incoming:", message);
    console.log("Sender:", senderId);
    console.log("Reply:", reply);

    await sendMessage(channel, reply);

    data.lastActive = Date.now();

  } catch (error) {
    console.error(
      "Webhook error:",
      error.response?.data || error.message
    );
  }
});

// ------------------------------
// CLEAR OLD CONVERSATIONS
// ------------------------------

setInterval(() => {
  const now = Date.now();

  for (const [key, data] of conversations.entries()) {
    if (now - data.lastActive > SESSION_TIME) {
      conversations.delete(key);
    }
  }
}, 5 * 60 * 1000);

// ------------------------------
// START SERVER
// ------------------------------

app.listen(PORT, () => {
  console.log(`Rexi is running on port ${PORT}`);
});
