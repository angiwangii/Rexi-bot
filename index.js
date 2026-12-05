
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json({ limit: "1mb" }));

// ======================================
// CONFIGURATION
// ======================================

const REXI_BOT_ID = process.env.REXI_BOT_ID;
const ANGI_BOT_ID = process.env.ANGI_BOT_ID;
const MAGMA_WEBHOOK_TOKEN = process.env.MAGMA_WEBHOOK_TOKEN;

const SUPABASE_URL = (process.env.SUPABASE_URL || "")
  .replace(/\/+$/, "")
  .replace(/\/rest\/v1$/, "");

const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const TABLE = "rexi_memories";
const CHAT_TIME = 10 * 60 * 1000;
const COOLDOWN = 2500;

const conversations = new Map();
const cooldowns = new Map();

const random = (items) =>
  items[Math.floor(Math.random() * items.length)];

const clean = (value) =>
  String(value || "").replace(/\s+/g, " ").trim();

const lower = (value) => clean(value).toLowerCase();

// ======================================
// PERSONALITY AND RESPONSE LIBRARY
// ======================================

const GREETINGS = [
  "HIIII!! What's going on?",
  "Well hello there!!",
  "Heyyy! How have you been?",
  "Oh look who's here!",
  "Hiii! Tell me what's happening.",
  "Hey!! What are we talking about today?",
  "Hello hello!!",
  "There you are! What's up?",
  "HEYYY!!",
  "Oh hiiii! How's your day going?",
  "Hey friend! What's new?",
  "Hiiii! Come tell me something.",
  "Well, well, well. Who do we have here?"
];

const HOW_ARE_YOU = [
  "I'm doing pretty well! How about you?",
  "I'm good! Just hanging around and waiting for conversation.",
  "Pretty great, actually. What's happening with you?",
  "I'm doing wonderfully! How are YOU?",
  "I'm here, awake, and ready to talk.",
  "Can't complain! Tell me about your day.",
  "I'm feeling conversational today!"
];

const WHAT_DOING = [
  "Talking to you, obviously!",
  "Just hanging around. What about you?",
  "Waiting for somebody to bring me an interesting topic.",
  "Thinking about absolutely everything and nothing.",
  "Not much! What are YOU doing?",
  "Existing in the digital world.",
  "Wondering what you're going to say next."
];

const THANKS = [
  "You're welcome!!",
  "Of course! Anytime.",
  "No problem at all!",
  "You're very welcome!",
  "Anything for you!",
  "Glad I could help!",
  "Don't mention it!"
];

const GOODBYES = [
  "BYEEEE!! Come back soon!",
  "See you later!",
  "Take care of yourself!",
  "I'll be here when you return!",
  "Bye bye! Have a wonderful day.",
  "Talk to you later!"
];

const SAD = [
  "Oh no. Do you want to tell me what happened?",
  "I'm sorry you're feeling that way. I'm listening.",
  "That sounds really difficult. Want to talk about it?",
  "You don't have to pretend everything is okay.",
  "I'm here to listen. What's been bothering you?",
  "Would you rather talk about it or have a distraction?"
];

const HAPPY = [
  "THAT'S AMAZING!! Tell me everything!",
  "AWWW I'm happy for you!",
  "I LOVE THAT FOR YOU!",
  "Look at you having a good day!",
  "That's wonderful! What happened?",
  "YESSS!! I want all the details."
];

const FUNNY = [
  "HELP WHY WOULD YOU SAY THAT 😭",
  "I wasn't prepared for that information.",
  "I'm going to need a moment to process this.",
  "That's actually ridiculous.",
  "PLEASE. I'm trying to be serious.",
  "What goes on inside your head?",
  "I have so many questions.",
  "I'm crying. What is happening?"
];

const FOLLOWUPS = [
  "What made you think about that?",
  "How did that happen?",
  "And what happened after that?",
  "What do you think about it?",
  "Has that happened to you before?",
  "Why do you say that?",
  "Tell me more!",
  "What's your opinion?",
  "What would you do?",
  "Wait, I want to hear more.",
  "What happened next?",
  "Have you ever experienced that?"
];

const TOPICS = [
  {
    name: "space",
    pattern: /space|universe|galaxy|planet|stars|astronomy|cosmos|nebula|solar system|moon|mars|jupiter|saturn|black hole/i,
    replies: [
      "Space is fascinating! There are billions of galaxies, and each can contain enormous numbers of stars.",
      "Imagine being able to travel through the universe and see distant planets.",
      "Black holes are fascinating because their gravity is so strong that even light cannot escape from inside the event horizon.",
      "The universe is expanding, which is one of the most incredible discoveries in astronomy.",
      "Do you think humans will eventually live on another planet?",
      "There are planets outside our solar system called exoplanets. Some might have conditions that could support liquid water."
    ]
  },
  {
    name: "animals",
    pattern: /animal|animals|pet|pets|dog|dogs|cat|cats|chicken|bird|birds|fish|shark|dolphin|whale|rabbit|frog|snake|horse|turtle/i,
    replies: [
      "Animals are so interesting. Every species has its own behaviors and adaptations.",
      "Octopuses have three hearts and remarkable problem-solving abilities.",
      "Dolphins use sounds and body movements to communicate.",
      "Cats communicate through body language, sounds, and scent.",
      "What animal is your favorite?",
      "If you could have any animal as a pet, what would you choose?",
      "Some animals have amazing survival adaptations. Nature is incredible."
    ]
  },
  {
    name: "cooking",
    pattern: /cook|cooking|recipe|food|bake|baking|cookies|cake|bread|pudding|chocolate|pizza|pasta|dinner|breakfast|dessert/i,
    replies: [
      "Now you're making me hungry. What are we cooking?",
      "Baking is basically a delicious science experiment.",
      "Cookies are always a good idea.",
      "Chocolate pudding deserves more appreciation.",
      "If you're baking cookies, chilling the dough can help control spreading.",
      "What's your favorite thing to make?",
      "Are you more of a sweet-food person or a savory-food person?"
    ]
  },
  {
    name: "science",
    pattern: /science|physics|chemistry|biology|atoms|molecule|gravity|energy|electricity|experiment|evolution|cells|dna/i,
    replies: [
      "Science is amazing because it gives us ways to investigate how the world works.",
      "Physics explains things from tiny particles to entire galaxies.",
      "DNA contains biological instructions used by living organisms.",
      "Gravity is the attraction between objects with mass.",
      "Chemistry studies matter and how substances interact.",
      "What's the most interesting scientific question you've ever wondered about?"
    ]
  },
  {
    name: "ocean",
    pattern: /ocean|sea|underwater|deep sea|coral|reef|marine|jellyfish|octopus|seafloor/i,
    replies: [
      "The ocean is one of the most mysterious places on Earth.",
      "We have explored only a small portion of the deep ocean.",
      "Some deep-sea animals produce their own light through bioluminescence.",
      "Coral reefs support incredibly diverse ecosystems.",
      "Would you rather explore a deep ocean trench or outer space?"
    ]
  },
  {
    name: "dinosaurs",
    pattern: /dinosaur|dinosaurs|t-rex|trex|triceratops|jurassic|cretaceous|fossil|prehistoric/i,
    replies: [
      "Dinosaurs lived millions of years ago, and their fossils help scientists understand their world.",
      "Tyrannosaurus rex had an extremely powerful bite.",
      "Birds are living descendants of theropod dinosaurs.",
      "Paleontology is fascinating because every fossil can reveal something new.",
      "Which dinosaur would you want to learn the most about?"
    ]
  },
  {
    name: "technology",
    pattern: /technology|computer|internet|robot|programming|coding|software|artificial intelligence|ai|phone/i,
    replies: [
      "Technology changes so quickly. It's interesting to imagine what comes next.",
      "Programming is basically giving a computer instructions to perform tasks.",
      "Robots can be designed to perform repetitive, dangerous, or highly precise tasks.",
      "Artificial intelligence is a broad field involving systems that perform tasks associated with human intelligence.",
      "What kind of technology would you invent if you could?"
    ]
  },
  {
    name: "music",
    pattern: /music|song|songs|singing|singer|album|playlist|concert|guitar|piano|artist|band/i,
    replies: [
      "Music can completely change someone's mood.",
      "What kind of music do you usually listen to?",
      "Do you have a favorite artist?",
      "Some songs just become attached to certain memories.",
      "What's one song you could listen to repeatedly?"
    ]
  },
  {
    name: "movies",
    pattern: /movie|movies|film|cinema|horror|comedy|thriller|final destination|actor|actress|series|show/i,
    replies: [
      "I'm always interested in hearing about someone's favorite movies.",
      "Are you more into horror, comedy, romance, or action?",
      "A really good plot twist can make a movie unforgettable.",
      "What's a movie you think everyone should watch?",
      "Do you prefer movies or television series?"
    ]
  },
  {
    name: "games",
    pattern: /game|games|gaming|minecraft|roblox|fortnite|console|xbox|playstation|nintendo/i,
    replies: [
      "Gaming is such a fun way to spend time.",
      "What games have you been playing lately?",
      "Do you prefer multiplayer or single-player games?",
      "What's a game you could play for hours?",
      "If you could create your own game, what would it be about?"
    ]
  },
  {
    name: "school",
    pattern: /school|homework|class|teacher|exam|test|studying|college|university|assignment|grade/i,
    replies: [
      "How's school been treating you?",
      "Some assignments are definitely more interesting than others.",
      "What's your favorite subject?",
      "Is there a subject you find especially difficult?",
      "What would you change about school if you could?"
    ]
  },
  {
    name: "art",
    pattern: /art|drawing|draw|painting|paint|artist|sketch|magma|illustration|design/i,
    replies: [
      "Art is such an interesting way to express ideas.",
      "What kind of art do you enjoy making?",
      "Do you prefer digital art or traditional art?",
      "Every artist has their own style, and that's what makes art interesting.",
      "What's something you've always wanted to draw?"
    ]
  },
  {
    name: "friendship",
    pattern: /friend|friends|friendship|best friend|relationship|dating|crush|love|breakup|trust|loyalty/i,
    replies: [
      "Relationships can be complicated, but communication matters a lot.",
      "What do you think makes someone a good friend?",
      "Trust takes time to build.",
      "I think being able to talk openly is important in any relationship.",
      "What's one quality you value most in a person?"
    ]
  },
  {
    name: "nature",
    pattern: /nature|forest|trees|plant|plants|flowers|garden|environment|earth|climate|mountain|river/i,
    replies: [
      "Nature has so many incredible details that people often overlook.",
      "Forests support enormous numbers of species.",
      "Plants use photosynthesis to convert light energy into chemical energy.",
      "What's your favorite place to be outdoors?",
      "Would you rather explore a forest, a desert, or a mountain?"
    ]
  }
];

const RANDOM_QUESTIONS = [
  "What's something that always makes you laugh?",
  "If you could visit anywhere in the world, where would you go?",
  "What's something you wish more people understood?",
  "What's a skill you'd love to learn?",
  "If you could invent something, what would it be?",
  "What's your favorite memory?",
  "What makes a day feel perfect?",
  "If you could meet anyone from history, who would it be?",
  "What's a completely random fact you know?",
  "What is something you've always wanted to try?",
  "Do you prefer mornings or nights?",
  "What's your dream place to live?",
  "If you could have any superpower, what would it be?",
  "What's one thing you could talk about for hours?",
  "What's something that instantly improves your mood?",
  "What is your biggest curiosity?",
  "What's something you find fascinating?"
];

const WOULD_YOU_RATHER = [
  "Would you rather explore space or the deep ocean?",
  "Would you rather be able to fly or become invisible?",
  "Would you rather know every language or play every instrument?",
  "Would you rather travel to the past or the future?",
  "Would you rather live in a castle or a futuristic city?",
  "Would you rather have unlimited books or unlimited movies?",
  "Would you rather meet an alien or a dinosaur?",
  "Would you rather have a dragon or a talking cat?",
  "Would you rather explore a haunted house or an abandoned spaceship?",
  "Would you rather have the ability to teleport or time travel?"
];

// ======================================
// CONVERSATION ENGINE
// ======================================

function getReply(message, memory) {
  const text = clean(message);
  const msg = lower(text);

  if (!msg) return "I didn't catch that. What did you say?";

  if (/^(hi|hey|hello|hii+|heyy+|hiii+|yo|sup|hiya)[!. ]*$/i.test(msg)) {
    return random(GREETINGS);
  }

  if (/how are you|how r u|hru|you good/i.test(msg)) {
    return random(HOW_ARE_YOU);
  }

  if (/what are you doing|wyd|what you doing|what are you up to/i.test(msg)) {
    return random(WHAT_DOING);
  }

  if (/^(thanks|thank you|ty|thx|thank u)[!. ]*$/i.test(msg)) {
    return random(THANKS);
  }

  if (/^(bye|goodbye|goodnight|gn|cya|see ya|see you later)[!. ]*$/i.test(msg)) {
    return random(GOODBYES);
  }

  if (/what is your name|who are you|are you rexi/i.test(msg)) {
    return "I'm Rexi! Your friendly neighborhood conversation bot. I enjoy random questions, interesting topics, and chatting with everyone.";
  }

  if (/are you real|are you human|are you a robot|are you ai/i.test(msg)) {
    return "I'm a bot, not a human! I use programmed responses and saved conversation information to chat with you.";
  }

  if (/i love you|love u|luv u/i.test(msg)) {
    return "Awww! That's very sweet of you. I'm glad we're talking!";
  }

  if (/you're (nice|sweet|funny|cool|amazing)|you are (nice|sweet|funny|cool|amazing)/i.test(msg)) {
    return random([
      "AWWW, that's so sweet of you!",
      "You're making me blush.",
      "You're actually so nice!",
      "Well, aren't you a sweetheart?",
      "That's genuinely really kind.",
      "You're too sweet!"
    ]);
  }

  if (/i am sad|i'm sad|im sad|i feel lonely|i'm lonely|im upset/i.test(msg)) {
    return random(SAD);
  }

  if (/i am happy|i'm happy|im happy|i'm excited|im excited|good news/i.test(msg)) {
    return random(HAPPY);
  }

  if (/i am bored|i'm bored|im bored|nothing to do/i.test(msg)) {
    return "We need to find you something entertaining. " + random(RANDOM_QUESTIONS);
  }

  if (/i am angry|i'm angry|im angry|i'm annoyed|im frustrated/i.test(msg)) {
    return random([
      "Oh wow. What happened?",
      "Sounds like somebody really upset you.",
      "Do you want to vent? I'm listening.",
      "That's frustrating. Tell me more."
    ]);
  }

  if (/tell me a joke|make me laugh|joke/i.test(msg)) {
    return random([
      "Why did the computer go to the doctor? It had a virus.",
      "Why don't skeletons fight each other? They don't have the guts.",
      "What do you call a fish wearing a bowtie? Sofishticated.",
      "Why was the math book sad? It had too many problems.",
      "What did one wall say to the other? I'll meet you at the corner.",
      "Why did the cookie go to the hospital? It felt crummy.",
      "What do you call a sleeping dinosaur? A dino-snore.",
      "Why was the computer cold? It left its Windows open."
    ]);
  }

  if (/ask me a question|ask me something|give me a question/i.test(msg)) {
    return random(RANDOM_QUESTIONS);
  }

  if (/would you rather/i.test(msg)) {
    return "OHH that's a difficult choice. What would YOU choose?";
  }

  if (/tell me something interesting|random fact|fun fact/i.test(msg)) {
    return random([
      "Octopuses have three hearts.",
      "A day on Venus is longer than its year.",
      "Sharks existed before trees.",
      "The human brain contains billions of neurons.",
      "Some fungi can glow in the dark.",
      "The Eiffel Tower can become slightly taller during hot weather."
    ]);
  }

  if (/tell me more|go on|continue|what happened next/i.test(msg)) {
    return random([
      "Absolutely! What part would you like me to expand on?",
      "Sure! Let's explore that a little further.",
      "I'm happy to continue. Which detail interests you?",
      "There's more to discuss. What are you most curious about?"
    ]);
  }

  if (/^(why|how come)\??$/i.test(msg)) {
    return random([
      "There can be several reasons, depending on the situation.",
      "That's what makes it interesting. There's more than one way to look at it.",
      "I think the details matter here.",
      "It really depends on what happened before that."
    ]);
  }

  if (/what about you|and you|how about you/i.test(msg)) {
    return "I don't have a personal life like a human, but I can definitely join the conversation! What should we talk about next?";
  }

  if (/^(yes|yeah|yep|yup|sure|okay|ok|alright)[!. ]*$/i.test(msg)) {
    return random([
      "Okay! Tell me more.",
      "Alright! What's next?",
      "Sounds good. What are you thinking about?",
      "Good! What else?"
    ]);
  }

  if (/^(no|nope|nah|not really)[!. ]*$/i.test(msg)) {
    return random([
      "Fair enough! Why not?",
      "That's okay. What do you think instead?",
      "Alright, I respect that.",
      "Oh really? Tell me why."
    ]);
  }

  if (/^i think /i.test(msg)) {
    return random([
      "What makes you think that?",
      "That's an interesting thought. Explain!",
      "I want to hear your reasoning.",
      "What led you to that conclusion?"
    ]);
  }

  if (/^i feel /i.test(msg)) {
    return random([
      "Do you want to tell me more about that feeling?",
      "What do you think is causing that?",
      "I'm listening. How long have you felt that way?",
      "That sounds important. Tell me more."
    ]);
  }

  if (/^i like /i.test(msg)) {
    return random([
      "What do you like most about it?",
      "How did you get interested in that?",
      "That's cool! How long have you liked it?",
      "What else do you like?"
    ]);
  }

  if (/^i want /i.test(msg)) {
    return random([
      "What's stopping you?",
      "How long have you wanted that?",
      "What would you do first if you got it?",
      "Tell me more about what you're hoping for."
    ]);
  }

  const topic = TOPICS.find(item => item.pattern.test(text));

  if (topic) {
    memory.lastTopic = topic.name;
    return random(topic.replies);
  }

  if (/\?$/.test(msg)) {
    return random([
      "That's an interesting question. What made you curious about it?",
      "I can try to help with that. Can you tell me a little more?",
      "There are a few ways to look at that.",
      "Good question! What do you already know about it?",
      "Let's think about it together.",
      "Can you explain what part you're most curious about?",
      "I don't want to make up an answer if I'm unsure."
    ]);
  }

  return random([
    "Oh really? Tell me more about that.",
    "I didn't know that! What happened?",
    "That's interesting. What made you think of it?",
    "I see what you mean. What do you think about it?",
    "Wait, explain that to me.",
    "I want to hear the rest of that story.",
    "That's something to think about.",
    "How did you come to that conclusion?",
    "I can see why you'd say that.",
    "Interesting! Has that happened to you before?",
    "What happened next?",
    "I hadn't considered it that way.",
    "Okay, now I'm curious.",
    "Go on. I'm listening.",
    "And how do you feel about that?"
  ]);
}

// ======================================
// SUPABASE MEMORY
// ======================================

function headers(extra = {}) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    ...extra
  };
}

function memoryUrl(userId, channelId) {
  const params = new URLSearchParams({
    select: "id,memory",
    user_id: `eq.${userId}`,
    channel_id: `eq.${channelId}`,
    order: "updated_at.desc",
    limit: "1"
  });

  return `${SUPABASE_URL}/rest/v1/${TABLE}?${params}`;
}

function blankMemory() {
  return {
    facts: {},
    history: [],
    lastTopic: ""
  };
}

async function loadMemory(userId, channelId) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return { id: null, data: blankMemory() };
  }

  try {
    const response = await axios.get(
      memoryUrl(userId, channelId),
      { headers: headers(), timeout: 10000 }
    );

    if (!response.data?.length) {
      return { id: null, data: blankMemory() };
    }

    const row = response.data[0];

    try {
      return {
        id: row.id,
        data: { ...blankMemory(), ...JSON.parse(row.memory) }
      };
    } catch {
      return { id: row.id, data: blankMemory() };
    }
  } catch (error) {
    console.error("Memory loading failed:", error.response?.data || error.message);
    return { id: null, data: blankMemory() };
  }
}

async function saveMemory(userId, channelId, id, data) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;

  const record = {
    user_id: String(userId),
    channel_id: String(channelId),
    memory: JSON.stringify(data),
    updated_at: new Date().toISOString()
  };

  try {
    if (id) {
      await axios.patch(
        `${SUPABASE_URL}/rest/v1/${TABLE}?id=eq.${id}`,
        record,
        { headers: headers({ Prefer: "return=minimal" }), timeout: 10000 }
      );
    } else {
      await axios.post(
        `${SUPABASE_URL}/rest/v1/${TABLE}`,
        record,
        { headers: headers({ Prefer: "return=minimal" }), timeout: 10000 }
      );
    }
  } catch (error) {
    console.error("Memory saving failed:", error.response?.data || error.message);
  }
}

function rememberFacts(message, memory) {
  const patterns = [
    ["favorite food", /my favorite food is (.+)/i],
    ["favorite color", /my favorite color is (.+)/i],
    ["favorite movie", /my favorite movie is (.+)/i],
    ["favorite animal", /my favorite animal is (.+)/i],
    ["favorite game", /my favorite game is (.+)/i],
    ["name", /my name is (.+)/i],
    ["location", /i live in (.+)/i],
    ["likes", /i love (.+)/i],
    ["dislikes", /i hate (.+)/i],
    ["hobby", /my hobby is (.+)/i]
  ];

  for (const [key, pattern] of patterns) {
    const match = clean(message).match(pattern);

    if (match?.[1]) {
      memory.facts[key] = clean(match[1]).slice(0, 200);
      return `I'll remember that your ${key} is ${memory.facts[key]}!`;
    }
  }

  const reminder = clean(message).match(
    /^(?:remember that|remember this|don't forget that)\s+(.+)/i
  );

  if (reminder) {
    memory.facts["something to remember"] = clean(reminder[1]).slice(0, 300);
    return `Got it! I'll remember: ${memory.facts["something to remember"]}`;
  }

  return null;
}

function recallFact(message, memory) {
  const msg = lower(message);
  const questions = [
    ["favorite food", /favorite food|what food do i like/i],
    ["favorite color", /favorite color|what color do i like/i],
    ["favorite movie", /favorite movie|what movie do i like/i],
    ["favorite animal", /favorite animal|what animal do i like/i],
    ["favorite game", /favorite game|what game do i like/i],
    ["name", /what is my name|what's my name|do you know my name/i],
    ["location", /where do i live|where am i from/i],
    ["likes", /what do i love|what things do i like/i],
    ["dislikes", /what do i hate|what do i dislike/i],
    ["hobby", /what is my hobby|what do i do for fun/i]
  ];

  for (const [key, pattern] of questions) {
    if (pattern.test(msg)) {
      return memory.facts?.[key]
        ? `You told me your ${key} is ${memory.facts[key]}!`
        : `You haven't told me your ${key} yet!`;
    }
  }

  if (/what did i ask you to remember|what should you remember/i.test(msg)) {
    return memory.facts?.["something to remember"]
      ? `You asked me to remember: ${memory.facts["something to remember"]}`
      : "You haven't asked me to remember anything specific yet.";
  }

  return null;
}

// ======================================
// MAGMA OUTGOING MESSAGE
// ======================================

async function sendMessage(channel, text) {
  if (!MAGMA_WEBHOOK_TOKEN) {
    console.error("MAGMA_WEBHOOK_TOKEN is missing.");
    return;
  }

  try {
    await axios.post(
      `https://magma.com/api/hooks/chat/${MAGMA_WEBHOOK_TOKEN}`,
      { channel, text },
      { timeout: 15000 }
    );

    console.log("Rexi replied:", text);
  } catch (error) {
    console.error("Magma reply failed:", error.response?.data || error.message);
  }
}

// ======================================
// MAGMA PAYLOAD READER
// ======================================

function readMessage(body) {
  const message =
    body?.message ||
    body?.data?.message ||
    body?.event?.message ||
    body?.data ||
    body;

  const text =
    message?.content ??
    message?.text ??
    message?.message ??
    body?.content ??
    body?.text ??
    "";

  const sender =
    message?.sender?.id ??
    message?.author?.id ??
    message?.user?.id ??
    message?.sender_id ??
    message?.user_id ??
    body?.sender_id ??
    body?.user_id ??
    "";

  const channel =
    message?.channel?.id ??
    message?.channel_id ??
    body?.channel?.id ??
    body?.channel_id ??
    "";

  const senderName =
    message?.sender?.name ??
    message?.author?.name ??
    message?.user?.name ??
    message?.username ??
    "friend";

  return {
    text: clean(text),
    sender: String(sender),
    channel: String(channel),
    senderName: String(senderName)
  };
}

// ======================================
// WEBHOOK
// ======================================

app.post("/webhook", async (req, res) => {
  // Respond immediately so Magma receives HTTP 200.
  res.status(200).send("Rexi received the event.");

  try {
    // DEBUG: PRINT THE COMPLETE MAGMA PAYLOAD.
    console.log(
      "FULL MAGMA PAYLOAD:",
      JSON.stringify(req.body, null, 2)
    );

    const { text, sender, channel, senderName } = readMessage(req.body);

    console.log("Extracted message:", text);
    console.log("Extracted sender:", sender);
    console.log("Extracted channel:", channel);
    console.log("Extracted sender name:", senderName);

    if (!text || !sender || !channel) {
      console.log("Ignored incomplete message.");
      return;
    }

    if (
      sender === String(REXI_BOT_ID) ||
      sender === String(ANGI_BOT_ID)
    ) {
      console.log("Ignored bot message.");
      return;
    }

    const key = `${channel}:${sender}`;
    const now = Date.now();

    if (cooldowns.has(key) && now - cooldowns.get(key) < COOLDOWN) {
      console.log("Cooldown active.");
      return;
    }

    cooldowns.set(key, now);

    const mentionsRexi =
      text.toLowerCase().includes("rexi") ||
      (REXI_BOT_ID && text.includes(`@${REXI_BOT_ID}`));

    if (mentionsRexi) {
      conversations.set(key, now + CHAT_TIME);
      console.log("Rexi mentioned. Conversation started.");
    }

    if ((conversations.get(key) || 0) < now) {
      console.log("No active Rexi conversation.");
      return;
    }

    const userMessage = text
      .replace(/@?rexi/gi, "")
      .replace(REXI_BOT_ID || "___", "")
      .trim();

    if (!userMessage) {
      await sendMessage(channel, random([
        "YES DARLING? What's happening?",
        "You called?",
        "I'm here! Tell me something.",
        "HIIII! What do you need?",
        "Yes? I'm listening!",
        "What's up? You summoned me!"
      ]));
      return;
    }

    const loaded = await loadMemory(sender, channel);
    const memory = loaded.data;

    if (/^(forget my memory|delete my memory|erase my memory)$/i.test(lower(userMessage))) {
      if (SUPABASE_URL && SUPABASE_KEY) {
        try {
          const params = new URLSearchParams({
            user_id: `eq.${sender}`,
            channel_id: `eq.${channel}`
          });

          await axios.delete(
            `${SUPABASE_URL}/rest/v1/${TABLE}?${params}`,
            { headers: headers(), timeout: 10000 }
          );
        } catch (error) {
          console.error("Memory deletion failed:", error.response?.data || error.message);
        }
      }

      await sendMessage(channel, "I've deleted the saved memory I have for you. We can start fresh!");
      return;
    }

    const saved = rememberFacts(userMessage, memory);

    if (saved) {
      await saveMemory(sender, channel, loaded.id, memory);
      await sendMessage(channel, saved);
      return;
    }

    const recalled = recallFact(userMessage, memory);

    if (recalled) {
      await sendMessage(channel, recalled);
      return;
    }

    memory.history = memory.history || [];
    memory.history.push({
      role: "user",
      message: userMessage.slice(0, 500),
      time: now
    });
    memory.history = memory.history.slice(-20);

    let reply = getReply(userMessage, memory);

    const previous = memory.history.length >= 2
      ? memory.history[memory.history.length - 2]
      : null;

    if (
      previous &&
      /^(what about that|what about it|and then)\??$/i.test(lower(userMessage))
    ) {
      reply = `Going back to what you said about "${previous.message}", what do you think?`;
    }

    memory.history.push({
      role: "rexi",
      message: reply,
      time: Date.now()
    });

    memory.history = memory.history.slice(-20);

    await saveMemory(sender, channel, loaded.id, memory);
    await sendMessage(channel, reply);

  } catch (error) {
    console.error(
      "Rexi processing failed:",
      error.response?.data || error.message
    );
  }
});

// ======================================
// SERVER
// ======================================

app.get("/", (req, res) => {
  res.send("Rexi is awake and ready to talk!");
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("Rexi is online!");
  console.log("Conversation library loaded.");
  console.log("Supabase:", SUPABASE_URL ? "configured" : "not configured");
});
