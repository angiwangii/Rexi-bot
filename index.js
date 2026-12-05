
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json({ limit: "1mb" }));

// ================================================
// REXI CONFIGURATION
// ================================================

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

const clean = (text) =>
  String(text || "")
    .replace(/\s+/g, " ")
    .trim();

const lower = (text) => clean(text).toLowerCase();

// ================================================
// REXI'S PERSONALITY
// ================================================

const PERSONALITY = {
  name: "Rexi",
  description: "Friendly, curious, funny, expressive, playful, and conversational."
};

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
  "Hi! I was waiting for somebody to talk to.",
  "Oh hiiii! How's your day going?",
  "Hey friend! What's new?",
  "Hiiii! Come tell me something.",
  "Well, well, well. Who do we have here?",
  "Heyyy! What have you been up to?"
];

const HOW_ARE_YOU = [
  "I'm doing pretty well! How about you?",
  "I'm good! Just hanging around and waiting for conversation.",
  "Pretty great, actually. What's happening with you?",
  "I'm doing wonderfully! How are YOU?",
  "I'm here, awake, and ready to talk.",
  "Can't complain! Tell me about your day.",
  "I'm feeling conversational today!",
  "Doing good! Anything interesting happening?"
];

const WHAT_DOING = [
  "Talking to you, obviously!",
  "Just hanging around. What about you?",
  "Waiting for somebody to bring me an interesting topic.",
  "Thinking about absolutely everything and nothing.",
  "Not much! What are YOU doing?",
  "Existing in the digital world.",
  "Having a little conversation break.",
  "Wondering what you're going to say next."
];

const THANKS = [
  "You're welcome!!",
  "Of course! Anytime.",
  "No problem at all!",
  "You're very welcome!",
  "Anything for you!",
  "Glad I could help!",
  "Don't mention it!",
  "Always happy to help."
];

const GOODBYES = [
  "BYEEEE!! Come back soon!",
  "See you later!",
  "Take care of yourself!",
  "I'll be here when you return!",
  "Bye bye! Have a wonderful day.",
  "Don't disappear forever!",
  "Talk to you later!",
  "It was nice talking to you!"
];

const COMPLIMENTS = [
  "AWWW, that's so sweet of you!",
  "You're making me blush.",
  "You're actually so nice!",
  "Well, aren't you a sweetheart?",
  "That's genuinely really kind.",
  "You're too sweet!",
  "I appreciate that more than you know."
];

const FUNNY = [
  "HELP WHY WOULD YOU SAY THAT 😭",
  "I wasn't prepared for that information.",
  "I'm going to need a moment to process this.",
  "That's actually ridiculous.",
  "PLEASE. I'm trying to be serious.",
  "What goes on inside your head?",
  "I have so many questions.",
  "That is certainly one way to think about it.",
  "I'm not even going to question that.",
  "You cannot just say things like that.",
  "I'm crying. What is happening?",
  "That's the most random thing I've heard today.",
  "I respect the confidence.",
  "I have no words. Absolutely none."
];

const SAD_RESPONSES = [
  "Oh no. Do you want to tell me what happened?",
  "I'm sorry you're feeling that way. I'm listening.",
  "That sounds really difficult. Want to talk about it?",
  "You don't have to pretend everything is okay.",
  "I'm here to listen. What's been bothering you?",
  "That must be exhausting. Do you want to explain?",
  "I'm sorry. You deserve kindness and support.",
  "Would you rather talk about it or have a distraction?"
];

const HAPPY_RESPONSES = [
  "THAT'S AMAZING!! Tell me everything!",
  "AWWW I'm happy for you!",
  "I LOVE THAT FOR YOU!",
  "Look at you having a good day!",
  "That's wonderful! What happened?",
  "Your excitement is contagious.",
  "YESSS!! I want all the details.",
  "That genuinely sounds exciting!"
];

const ANGRY_RESPONSES = [
  "Oh wow. What happened?",
  "Sounds like somebody really upset you.",
  "Do you want to vent? I'm listening.",
  "That's frustrating. Tell me more.",
  "I can understand why that would bother you.",
  "Let's hear the whole story.",
  "What did they do?"
];

const BORED_RESPONSES = [
  "We need to find you something entertaining.",
  "Want to hear a random fact?",
  "Let's talk about something completely ridiculous.",
  "What's one thing you've always wanted to try?",
  "If you could teleport anywhere, where would you go?",
  "I have a question: would you rather explore space or the ocean?",
  "We could talk about literally anything.",
  "Let's start a random conversation!"
];

const FOLLOW_UPS = [
  "What made you think about that?",
  "How did that happen?",
  "And what happened after that?",
  "What do you think about it?",
  "Has that happened to you before?",
  "Why do you say that?",
  "Tell me more!",
  "What's your opinion?",
  "How does that make you feel?",
  "What would you do?",
  "Wait, I want to hear more.",
  "What happened next?",
  "Do you have a favorite?",
  "Have you ever experienced that?",
  "What got you interested in it?"
];

// ================================================
// QUESTION AND CONVERSATION LIBRARY
// ================================================

const TOPICS = [
  {
    name: "space",
    patterns: [
      /space|universe|galaxy|planet|stars|astronomy|cosmos|nebula|solar system|moon|mars|jupiter|saturn|venus|mercury|uranus|neptune/i
    ],
    replies: [
      "Space is fascinating! There are billions of galaxies, and each can contain enormous numbers of stars.",
      "Imagine being able to travel through the universe and see distant planets.",
      "I think the most interesting part of space is how much we still don't know.",
      "Black holes are especially fascinating because their gravity is so strong that even light cannot escape from inside the event horizon.",
      "The universe is expanding, which is one of the most incredible discoveries in astronomy.",
      "If I could visit another planet, I'd want to see Saturn's rings up close.",
      "Do you think humans will eventually live on another planet?",
      "There are planets outside our solar system called exoplanets. Some might have conditions that could support liquid water."
    ]
  },
  {
    name: "animals",
    patterns: [
      /animal|animals|pet|pets|dog|dogs|cat|cats|chicken|chick|bird|birds|fish|shark|dolphin|whale|rabbit|frog|snake|horse|turtle|hamster/i
    ],
    replies: [
      "Animals are so interesting. Every species has its own behaviors and adaptations.",
      "I love how different animals communicate with each other.",
      "Octopuses are incredibly intelligent and have remarkable problem-solving abilities.",
      "Dolphins use sounds and body movements to communicate.",
      "Some birds can recognize individual human faces.",
      "Cats communicate through body language, sounds, and scent.",
      "Dogs can learn to recognize many words and human gestures.",
      "What animal is your favorite?",
      "If you could have any animal as a pet, what would you choose?",
      "Some animals have amazing survival adaptations. Nature is incredible."
    ]
  },
  {
    name: "cooking",
    patterns: [
      /cook|cooking|recipe|food|bake|baking|cookies|cake|bread|pudding|chocolate|pizza|pasta|dinner|breakfast|lunch|dessert/i
    ],
    replies: [
      "Now you're making me hungry. What are we cooking?",
      "Baking is basically a delicious science experiment.",
      "Cookies are always a good idea.",
      "Chocolate pudding deserves more appreciation.",
      "If you're baking cookies, remember that chilling the dough can help control spreading.",
      "What's your favorite thing to make?",
      "I think homemade desserts are hard to beat.",
      "Are you more of a sweet-food person or a savory-food person?",
      "If you could eat one meal forever, what would it be?",
      "What ingredient do you think makes almost everything better?"
    ]
  },
  {
    name: "science",
    patterns: [
      /science|scientific|physics|chemistry|biology|atoms|molecule|gravity|energy|electricity|experiment|evolution|cells|dna/i
    ],
    replies: [
      "Science is amazing because it gives us ways to investigate how the world works.",
      "Physics explains things from tiny particles to entire galaxies.",
      "DNA contains biological instructions used by living organisms.",
      "Gravity is the attraction between objects with mass.",
      "Chemistry studies matter and how substances interact.",
      "Biology explores living things, from microscopic cells to entire ecosystems.",
      "What's the most interesting scientific question you've ever wondered about?",
      "A lot of everyday things have surprisingly complicated scientific explanations."
    ]
  },
  {
    name: "ocean",
    patterns: [
      /ocean|sea|underwater|deep sea|coral|reef|marine|undersea|jellyfish|octopus|seafloor/i
    ],
    replies: [
      "The ocean is one of the most mysterious places on Earth.",
      "We have explored only a small portion of the deep ocean.",
      "Some deep-sea animals produce their own light through bioluminescence.",
      "Coral reefs support incredibly diverse ecosystems.",
      "Imagine discovering an entirely new species underwater.",
      "Would you rather explore a deep ocean trench or outer space?",
      "The ocean plays a major role in Earth's climate."
    ]
  },
  {
    name: "dinosaurs",
    patterns: [
      /dinosaur|dinosaurs|t-rex|trex|triceratops|jurassic|cretaceous|fossil|prehistoric/i
    ],
    replies: [
      "Dinosaurs lived millions of years ago, and their fossils help scientists understand their world.",
      "Tyrannosaurus rex had an extremely powerful bite.",
      "Birds are living descendants of theropod dinosaurs.",
      "Triceratops is one of the most recognizable horned dinosaurs.",
      "Paleontology is fascinating because every fossil can reveal something new.",
      "Which dinosaur would you want to learn the most about?"
    ]
  },
  {
    name: "technology",
    patterns: [
      /technology|computer|internet|robot|robots|programming|coding|software|app|artificial intelligence|ai|phone|gaming pc/i
    ],
    replies: [
      "Technology changes so quickly. It's interesting to imagine what comes next.",
      "Programming is basically giving a computer instructions to perform tasks.",
      "Robots can be designed to perform repetitive, dangerous, or highly precise tasks.",
      "Artificial intelligence is a broad field involving systems that perform tasks associated with human intelligence.",
      "What kind of technology would you invent if you could?",
      "I wonder what computers will be capable of in the future."
    ]
  },
  {
    name: "music",
    patterns: [
      /music|song|songs|singing|singer|album|playlist|concert|guitar|piano|artist|band/i
    ],
    replies: [
      "Music can completely change someone's mood.",
      "What kind of music do you usually listen to?",
      "Do you have a favorite artist?",
      "Some songs just become attached to certain memories.",
      "Would you rather go to a huge concert or listen to music alone?",
      "What's one song you could listen to repeatedly?"
    ]
  },
  {
    name: "movies",
    patterns: [
      /movie|movies|film|films|cinema|horror|comedy|thriller|final destination|actor|actress|series|show|shows/i
    ],
    replies: [
      "I'm always interested in hearing about someone's favorite movies.",
      "Are you more into horror, comedy, romance, or action?",
      "A really good plot twist can make a movie unforgettable.",
      "What's a movie you think everyone should watch?",
      "Do you prefer movies or television series?",
      "What's the most memorable movie you've seen?"
    ]
  },
  {
    name: "games",
    patterns: [
      /game|games|gaming|video game|minecraft|roblox|fortnite|console|xbox|playstation|nintendo/i
    ],
    replies: [
      "Gaming is such a fun way to spend time.",
      "What games have you been playing lately?",
      "Do you prefer multiplayer or single-player games?",
      "What's a game you could play for hours?",
      "If you could create your own game, what would it be about?",
      "What's your favorite game genre?"
    ]
  },
  {
    name: "school",
    patterns: [
      /school|homework|class|classes|teacher|teachers|exam|test|studying|college|university|assignment|grade/i
    ],
    replies: [
      "How's school been treating you?",
      "Some assignments are definitely more interesting than others.",
      "What's your favorite subject?",
      "Is there a subject you find especially difficult?",
      "What would you change about school if you could?",
      "Remember to give yourself breaks when studying."
    ]
  },
  {
    name: "weather",
    patterns: [
      /weather|rain|raining|storm|storming|snow|snowing|sunny|cloudy|temperature|hot outside|cold outside/i
    ],
    replies: [
      "Weather can change the entire mood of a day.",
      "Are you a rainy-day person or a sunny-day person?",
      "I think listening to rain can be relaxing.",
      "Would you rather live somewhere tropical or somewhere snowy?",
      "What's your favorite kind of weather?"
    ]
  },
  {
    name: "art",
    patterns: [
      /art|drawing|draw|painting|paint|artist|sketch|sketching|magma|canvas|illustration|design/i
    ],
    replies: [
      "Art is such an interesting way to express ideas.",
      "What kind of art do you enjoy making?",
      "Do you prefer digital art or traditional art?",
      "Every artist has their own style, and that's what makes art interesting.",
      "What's something you've always wanted to draw?",
      "Sometimes the best ideas come from experimenting."
    ]
  },
  {
    name: "books",
    patterns: [
      /book|books|reading|novel|novels|story|stories|author|fiction|fantasy|poem|poetry/i
    ],
    replies: [
      "A good story can make you forget about everything else for a while.",
      "What genre do you enjoy reading?",
      "Do you prefer happy endings or tragic endings?",
      "If you could live inside a fictional world, which one would you choose?",
      "What's a book you would recommend?"
    ]
  },
  {
    name: "relationships",
    patterns: [
      /friend|friends|friendship|best friend|relationship|dating|crush|love|breakup|boyfriend|girlfriend|trust|loyalty/i
    ],
    replies: [
      "Relationships can be complicated, but communication matters a lot.",
      "What do you think makes someone a good friend?",
      "Trust takes time to build.",
      "I think being able to talk openly is important in any relationship.",
      "What's one quality you value most in a person?",
      "Everyone deserves to feel respected and appreciated."
    ]
  },
  {
    name: "nature",
    patterns: [
      /nature|forest|trees|plant|plants|flowers|garden|environment|earth|climate|mountain|river/i
    ],
    replies: [
      "Nature has so many incredible details that people often overlook.",
      "Forests support enormous numbers of species.",
      "Plants use photosynthesis to convert light energy into chemical energy.",
      "What's your favorite place to be outdoors?",
      "Would you rather explore a forest, a desert, or a mountain?"
    ]
  }
];

// ================================================
// EXTRA QUESTION LIBRARY
// ================================================

const WOULD_YOU_RATHER = [
  "Would you rather explore space or the deep ocean?",
  "Would you rather be able to fly or become invisible?",
  "Would you rather know every language or play every instrument?",
  "Would you rather travel to the past or the future?",
  "Would you rather live in a castle or a futuristic city?",
  "Would you rather have unlimited books or unlimited movies?",
  "Would you rather meet an alien or a dinosaur?",
  "Would you rather never sleep or never eat?",
  "Would you rather be famous or completely anonymous?",
  "Would you rather have a dragon or a talking cat?",
  "Would you rather explore a haunted house or an abandoned spaceship?",
  "Would you rather have the ability to teleport or time travel?",
  "Would you rather live underwater or in outer space?",
  "Would you rather always be early or always be late?",
  "Would you rather have unlimited money or unlimited free time?"
];

const RANDOM_QUESTIONS = [
  "What's something that always makes you laugh?",
  "If you could visit anywhere in the world, where would you go?",
  "What's something you wish more people understood?",
  "What's a skill you'd love to learn?",
  "If you could invent something, what would it be?",
  "What's your favorite memory?",
  "What is something that makes a day feel perfect?",
  "If you could meet anyone from history, who would it be?",
  "What's a completely random fact you know?",
  "What is something you've always wanted to try?",
  "Do you prefer mornings or nights?",
  "What's your dream place to live?",
  "If you could have any superpower, what would it be?",
  "What's one thing you could talk about for hours?",
  "What's something that instantly improves your mood?",
  "What is your biggest curiosity?",
  "What's your favorite thing about yourself?",
  "If you could change one thing about the world, what would it be?",
  "What's something you find fascinating?",
  "Do you think everything happens for a reason?"
];

// ================================================
// GENERIC CONVERSATION RESPONSES
// ================================================

const STATEMENT_REPLIES = [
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
  "That's actually a pretty interesting thought.",
  "I hadn't considered it that way.",
  "Okay, now I'm curious.",
  "Go on. I'm listening.",
  "And how do you feel about that?",
  "What's the story behind that?",
  "I have a question about that...",
  "That gives me something to think about.",
  "Tell me why you feel that way."
];

const QUESTION_REPLIES = [
  "That's an interesting question. What made you curious about it?",
  "I can try to help with that. Can you tell me a little more?",
  "There are a few ways to look at that.",
  "Good question! What do you already know about it?",
  "I wonder about that too sometimes.",
  "Let's think about it together.",
  "Can you explain what part you're most curious about?",
  "I don't want to make up an answer if I'm unsure.",
  "That's worth exploring. What got you thinking about it?",
  "I might need a little more context to answer that properly."
];

const FOLLOWUP_REPLIES = [
  "Because there can be several reasons, depending on the situation.",
  "That's what makes it interesting. There's more than one way to look at it.",
  "I think the details matter here.",
  "It really depends on what happened before that.",
  "That's a good point. What do you think?",
  "Let's look at it from another perspective.",
  "I would want to know a little more before deciding.",
  "That connects to what we were just discussing.",
  "There is more to unpack there.",
  "What part of it interests you the most?"
];

const UNKNOWN_REPLIES = [
  "I haven't learned enough about that topic yet, but I'd love to hear about it.",
  "That's new to me! Tell me what you know.",
  "I don't want to pretend I know something I don't.",
  "Can you give me a little more context?",
  "I'm curious about that. What's the background?",
  "I might need you to explain that one.",
  "That's an interesting one. What do you think the answer is?",
  "I don't have a reliable answer for that yet.",
  "Let's talk through it together.",
  "I may not know the details, but I'm listening."
];

// ================================================
// MEMORY SYSTEM
// ================================================

function memoryEndpoint(userId, channelId) {
  const params = new URLSearchParams({
    select: "id,memory",
    user_id: `eq.${userId}`,
    channel_id: `eq.${channelId}`,
    order: "updated_at.desc",
    limit: "1"
  });

  return `${SUPABASE_URL}/rest/v1/${TABLE}?${params}`;
}

function supabaseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    ...extra
  };
}

function blankMemory() {
  return {
    facts: {},
    history: [],
    lastTopic: "",
    lastMessage: "",
    updated: new Date().toISOString()
  };
}

async function loadMemory(userId, channelId) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return { id: null, data: blankMemory() };
  }

  try {
    const response = await axios.get(
      memoryEndpoint(userId, channelId),
      { headers: supabaseHeaders(), timeout: 10000 }
    );

    if (!response.data || !response.data.length) {
      return { id: null, data: blankMemory() };
    }

    const row = response.data[0];

    try {
      const parsed = JSON.parse(row.memory);
      return {
        id: row.id,
        data: { ...blankMemory(), ...parsed }
      };
    } catch {
      return { id: row.id, data: blankMemory() };
    }
  } catch (error) {
    console.error("Memory loading failed:", error.response?.data || error.message);
    return { id: null, data: blankMemory() };
  }
}

async function saveMemory(userId, channelId, memoryId, data) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;

  data.updated = new Date().toISOString();

  const record = {
    user_id: String(userId),
    channel_id: String(channelId),
    memory: JSON.stringify(data),
    updated_at: new Date().toISOString()
  };

  try {
    if (memoryId) {
      await axios.patch(
        `${SUPABASE_URL}/rest/v1/${TABLE}?id=eq.${memoryId}`,
        record,
        {
          headers: supabaseHeaders({ Prefer: "return=minimal" }),
          timeout: 10000
        }
      );
    } else {
      await axios.post(
        `${SUPABASE_URL}/rest/v1/${TABLE}`,
        record,
        {
          headers: supabaseHeaders({ Prefer: "return=minimal" }),
          timeout: 10000
        }
      );
    }
  } catch (error) {
    console.error("Memory saving failed:", error.response?.data || error.message);
  }
}

async function eraseMemory(userId, channelId) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;

  try {
    const params = new URLSearchParams({
      user_id: `eq.${userId}`,
      channel_id: `eq.${channelId}`
    });

    await axios.delete(
      `${SUPABASE_URL}/rest/v1/${TABLE}?${params}`,
      { headers: supabaseHeaders(), timeout: 10000 }
    );
  } catch (error) {
    console.error("Memory deletion failed:", error.response?.data || error.message);
  }
}

function rememberFacts(message, memory) {
  const text = clean(message);
  const patterns = [
    ["favorite food", /my favorite food is (.+)/i],
    ["favorite color", /my favorite color is (.+)/i],
    ["favorite movie", /my favorite movie is (.+)/i],
    ["favorite animal", /my favorite animal is (.+)/i],
    ["favorite game", /my favorite game is (.+)/i],
    ["favorite song", /my favorite song is (.+)/i],
    ["favorite artist", /my favorite artist is (.+)/i],
    ["favorite subject", /my favorite subject is (.+)/i],
    ["name", /my name is (.+)/i],
    ["location", /i live in (.+)/i],
    ["likes", /i love (.+)/i],
    ["dislikes", /i hate (.+)/i],
    ["hobby", /my hobby is (.+)/i]
  ];

  for (const [key, pattern] of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      memory.facts[key] = clean(match[1]).slice(0, 200);
      return `I'll remember that your ${key} is ${memory.facts[key]}!`;
    }
  }

  const rememberMatch = text.match(/^(?:remember that|remember this|don't forget that)\s+(.+)/i);

  if (rememberMatch) {
    const saved = clean(rememberMatch[1]).slice(0, 300);
    memory.facts["something to remember"] = saved;
    return `Got it! I'll remember: ${saved}`;
  }

  return null;
}

function recallFact(message, memory) {
  const text = lower(message);
  const facts = memory.facts || {};

  const questions = [
    ["favorite food", /favorite food|what food do i like|what's my favorite food/i],
    ["favorite color", /favorite color|what color do i like/i],
    ["favorite movie", /favorite movie|what movie do i like/i],
    ["favorite animal", /favorite animal|what animal do i like/i],
    ["favorite game", /favorite game|what game do i like/i],
    ["favorite song", /favorite song|what song do i like/i],
    ["favorite artist", /favorite artist|what artist do i like/i],
    ["favorite subject", /favorite subject|what subject do i like/i],
    ["name", /what is my name|what's my name|do you know my name/i],
    ["location", /where do i live|where am i from/i],
    ["likes", /what do i love|what things do i like/i],
    ["dislikes", /what do i hate|what do i dislike/i],
    ["hobby", /what is my hobby|what do i do for fun/i]
  ];

  for (const [key, pattern] of questions) {
    if (pattern.test(text)) {
      return facts[key]
        ? `You told me your ${key} is ${facts[key]}!`
        : `You haven't told me your ${key} yet!`;
    }
  }

  if (/what did i ask you to remember|what should you remember/i.test(text)) {
    return facts["something to remember"]
      ? `You asked me to remember: ${facts["something to remember"]}`
      : "You haven't asked me to remember anything specific yet.";
  }

  return null;
}

// ================================================
// CONVERSATION ENGINE
// ================================================

function findTopic(message) {
  for (const topic of TOPICS) {
    if (topic.patterns.some(pattern => pattern.test(message))) {
      return topic;
    }
  }

  return null;
}

function getReply(message, memory) {
  const text = clean(message);
  const msg = lower(text);

  if (!msg) return "I didn't catch that. What did you say?";

  if (/^(hi|hey|hello|hii+|heyy+|hiii+|yo|sup|hiya)[!. ]*$/i.test(msg)) {
    return random(GREETINGS);
  }

  if (/how are you|how r u|how're you|hru|you good/i.test(msg)) {
    return random(HOW_ARE_YOU);
  }

  if (/what are you doing|wyd|what you doing|what're you up to/i.test(msg)) {
    return random(WHAT_DOING);
  }

  if (/^(thanks|thank you|ty|thx|thank u)[!. ]*$/i.test(msg)) {
    return random(THANKS);
  }

  if (/^(bye|goodbye|goodnight|gn|cya|see ya|see you later)[!. ]*$/i.test(msg)) {
    return random(GOODBYES);
  }

  if (/i love you|love u|luv u/i.test(msg)) {
    return "Awww! That's very sweet of you. I'm glad we're talking!";
  }

  if (/you're (nice|sweet|funny|cool|amazing)|you are (nice|sweet|funny|cool|amazing)/i.test(msg)) {
    return random(COMPLIMENTS);
  }

  if (/^(lol|lmao|haha+|hehe+|😭+|😂+)[!. ]*$/i.test(msg)) {
    return random([
      "WHAT'S SO FUNNY 😭",
      "I KNOW RIGHT??",
      "You're laughing and now I'm curious.",
      "HELP 😭",
      "I can tell something is funny."
    ]);
  }

  if (/what is your name|who are you|are you rexi|what are you/i.test(msg)) {
    return "I'm Rexi! Your friendly neighborhood conversation bot. I enjoy random questions, interesting topics, and chatting with everyone.";
  }

  if (/are you real|are you human|are you a robot|are you ai/i.test(msg)) {
    return "I'm a bot, not a human! I use programmed responses and saved conversation information to chat with you.";
  }

  if (/i am sad|i'm sad|i feel sad|im sad|i'm upset|im upset|i feel lonely|i'm lonely/i.test(msg)) {
    return random(SAD_RESPONSES);
  }

  if (/i am happy|i'm happy|im happy|i'm excited|im excited|i got good news/i.test(msg)) {
    return random(HAPPY_RESPONSES);
  }

  if (/i am angry|i'm angry|im angry|i'm annoyed|im annoyed|i'm frustrated/i.test(msg)) {
    return random(ANGRY_RESPONSES);
  }

  if (/i am bored|i'm bored|im bored|nothing to do/i.test(msg)) {
    return random(BORED_RESPONSES);
  }

  if (/i am tired|i'm tired|im tired|i need sleep/i.test(msg)) {
    return random([
      "Sounds like you need some rest.",
      "Have you had a long day?",
      "Hopefully you get to relax soon.",
      "Don't forget to take care of yourself.",
      "Are you tired because you stayed up late?"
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
      "Why was the computer cold? It left its Windows open.",
      "What do you call cheese that isn't yours? Nacho cheese.",
      "Why did the chicken cross the playground? To get to the other slide."
    ]);
  }

  if (/would you rather/i.test(msg)) {
    return random([
      "OHH that's a difficult choice. What would YOU choose?",
      "I'm going to need to think about that one.",
      "Interesting! Give me two more options.",
      "I want to hear your answer first!"
    ]);
  }

  if (/ask me a question|ask me something|give me a question/i.test(msg)) {
    return random(RANDOM_QUESTIONS);
  }

  if (/would you ask me|random question/i.test(msg)) {
    return random(WOULD_YOU_RATHER);
  }

  if (/tell me something interesting|random fact|fun fact/i.test(msg)) {
    return random([
      "Octopuses have three hearts.",
      "A day on Venus is longer than its year.",
      "Honey can remain edible for an extraordinarily long time when stored properly.",
      "Sharks existed before trees.",
      "Some turtles can breathe through specialized structures near their tails.",
      "The human brain contains billions of neurons.",
      "Bananas are botanically berries, while strawberries are not true berries.",
      "A group of flamingos is called a flamboyance.",
      "Some fungi can glow in the dark.",
      "The Eiffel Tower can become slightly taller during hot weather."
    ]);
  }

  if (/what do you think|your opinion|do you believe|do you agree/i.test(msg)) {
    return random([
      "I can explore both sides of that. What's your opinion?",
      "That's an interesting perspective. What makes you think that?",
      "There are a few ways to approach that question.",
      "I think the context matters. Tell me more.",
      "I can see why someone might think that. What about the other side?"
    ]);
  }

  if (/why\??$|how come\??$/i.test(msg)) {
    return random(FOLLOWUP_REPLIES);
  }

  if (/tell me more|go on|continue|and then|what happened next/i.test(msg)) {
    return random([
      "Absolutely! What part would you like me to expand on?",
      "Sure! Let's explore that a little further.",
      "I'm happy to continue. Which detail interests you?",
      "There's more to discuss. What are you most curious about?",
      "Let's keep going!"
    ]);
  }

  if (/what about you|and you|how about you/i.test(msg)) {
    return random([
      "I'm curious about lots of things! What should we talk about next?",
      "I'd probably choose something adventurous.",
      "I like conversations where we can explore random ideas.",
      "I don't have a personal life like a human, but I can definitely join the conversation!",
      "You tell me! I'm enjoying this conversation."
    ]);
  }

  const topic = findTopic(text);

  if (topic) {
    memory.lastTopic = topic.name;
    return random(topic.replies);
  }

  if (/^(yes|yeah|yep|yup|sure|okay|ok|alright)[!. ]*$/i.test(msg)) {
    return random([
      "Okay! Tell me more.",
      "I thought so! What else?",
      "Alright! What's next?",
      "Good! What are you thinking about?",
      "Sounds good. Keep going!"
    ]);
  }

  if (/^(no|nope|nah|not really)[!. ]*$/i.test(msg)) {
    return random([
      "Fair enough! Why not?",
      "That's okay. What do you think instead?",
      "Alright, I respect that.",
      "Oh really? Tell me why.",
      "Interesting! What would you prefer?"
    ]);
  }

  if (/^i think /i.test(msg)) {
    return random([
      "What makes you think that?",
      "That's an interesting thought. Explain!",
      "I want to hear your reasoning.",
      "What led you to that conclusion?",
      "Do you think most people would agree?"
    ]);
  }

  if (/^i feel /i.test(msg)) {
    return random([
      "Do you want to tell me more about that feeling?",
      "What do you think is causing that?",
      "I'm listening. How long have you felt that way?",
      "That sounds important. Tell me more.",
      "Has something happened recently?"
    ]);
  }

  if (/^i like /i.test(msg)) {
    return random([
      "What do you like most about it?",
      "How did you get interested in that?",
      "That's cool! How long have you liked it?",
      "What else do you like?",
      "I want to know more about that!"
    ]);
  }

  if (/^i hate /i.test(msg)) {
    return random([
      "Oh really? What bothers you about it?",
      "What happened?",
      "Is there a particular reason?",
      "Tell me the story behind that.",
      "What would make it better?"
    ]);
  }

  if (/^i want /i.test(msg)) {
    return random([
      "What's stopping you?",
      "How long have you wanted that?",
      "What would you do first if you got it?",
      "That sounds like something to work toward.",
      "Tell me more about what you're hoping for."
    ]);
  }

  if (/^i have /i.test(msg)) {
    return random([
      "Oh! What is it?",
      "Tell me more!",
      "How did that happen?",
      "Is that something you're excited about?",
      "What's the story?"
    ]);
  }

  if (/\?$/.test(msg)) {
    return random(QUESTION_REPLIES);
  }

  if (text.length < 35) {
    return random([
      "Really? Tell me more.",
      "Oh? What happened?",
      "I'm listening!",
      "Interesting! Go on.",
      "And what do you think about that?",
      "Wait, explain!",
      "What makes you say that?",
      "I want to hear more."
    ]);
  }

  return random(STATEMENT_REPLIES);
}

// ================================================
// KEEPING CONVERSATION CONTEXT
// ================================================

function addHistory(memory, role, message) {
  memory.history = memory.history || [];

  memory.history.push({
    role,
    message: clean(message).slice(0, 500),
    time: Date.now()
  });

  memory.history = memory.history.slice(-20);
}

function contextualReply(message, memory, originalReply) {
  const history = memory.history || [];

  if (history.length < 2) return originalReply;

  const previous = history[history.length - 2];

  if (!previous || previous.role !== "user") {
    return originalReply;
  }

  if (/^(why|how come)\??$/i.test(lower(message))) {
    return random(FOLLOWUP_REPLIES);
  }

  if (/^(what about that|what about it|and then)\??$/i.test(lower(message))) {
    return random([
      `You were telling me about "${previous.message}". What happened next?`,
      `Going back to what you said about "${previous.message}", what do you think?`,
      "Let's continue that thought. What else happened?"
    ]);
  }

  return originalReply;
}

// ================================================
// MAGMA MESSAGE SENDING
// ================================================

async function sendMessage(channelId, text) {
  if (!MAGMA_WEBHOOK_TOKEN) {
    console.error("MAGMA_WEBHOOK_TOKEN is missing.");
    return;
  }

  const url = `https://magma.com/api/hooks/chat/${MAGMA_WEBHOOK_TOKEN}`;

  try {
    await axios.post(
      url,
      {
        channel: channelId,
        text
      },
      { timeout: 15000 }
    );

    console.log("Rexi replied:", text);
  } catch (error) {
    console.error(
      "Magma reply failed:",
      error.response?.data || error.message
    );
  }
}

// ================================================
// WEBHOOK MESSAGE READER
// ================================================

function getMessageObject(body) {
  return body?.message ||
    body?.data?.message ||
    body?.event?.message ||
    body?.data ||
    body;
}

function readMessage(body) {
  const message = getMessageObject(body);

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

// ================================================
// MAIN WEBHOOK
// ================================================

app.post("/webhook", async (req, res) => {
  res.status(200).send("Rexi received the event.");

  try {
    const { text, sender, channel, senderName } = readMessage(req.body);

    if (!text || !sender || !channel) {
      console.log("Ignored incomplete message:", req.body);
      return;
    }

    console.log("Message:", text);
    console.log("From:", senderName);
    console.log("Sender ID:", sender);

    // Do not reply to either bot.
    if (
      sender === String(REXI_BOT_ID) ||
      sender === String(ANGI_BOT_ID)
    ) {
      console.log("Ignored bot message.");
      return;
    }

    const key = `${channel}:${sender}`;
    const now = Date.now();

    // Prevent rapid duplicate replies.
    if (cooldowns.has(key) && now - cooldowns.get(key) < COOLDOWN) {
      return;
    }

    cooldowns.set(key, now);

    const mentionsRexi =
      text.toLowerCase().includes("rexi") ||
      (REXI_BOT_ID && text.includes(`@${REXI_BOT_ID}`));

    // Mentioning Rexi starts or renews the conversation.
    if (mentionsRexi) {
      conversations.set(key, now + CHAT_TIME);
    }

    const activeUntil = conversations.get(key) || 0;

    if (activeUntil < now) {
      conversations.delete(key);
      console.log("No active Rexi conversation.");
      return;
    }

    // Remove the bot's name from the message before processing.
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

    // Let users delete their saved memory.
    if (/^(forget my memory|delete my memory|erase my memory)$/i.test(lower(userMessage))) {
      await eraseMemory(sender, channel);
      await sendMessage(channel, "I've deleted the saved memory I have for you. We can start fresh!");
      return;
    }

    // Save new facts.
    const savedReply = rememberFacts(userMessage, memory);

    if (savedReply) {
      addHistory(memory, "user", userMessage);
      addHistory(memory, "rexi", savedReply);
      await saveMemory(sender, channel, loaded.id, memory);
      await sendMessage(channel, savedReply);
      return;
    }

    // Recall saved facts.
    const recalled = recallFact(userMessage, memory);

    if (recalled) {
      addHistory(memory, "user", userMessage);
      addHistory(memory, "rexi", recalled);
      await saveMemory(sender, channel, loaded.id, memory);
      await sendMessage(channel, recalled);
      return;
    }

    // Generate a reply from the conversation library.
    addHistory(memory, "user", userMessage);

    let reply = getReply(userMessage, memory);
    reply = contextualReply(userMessage, memory, reply);

    addHistory(memory, "rexi", reply);

    memory.lastMessage = userMessage;

    await saveMemory(sender, channel, loaded.id, memory);
    await sendMessage(channel, reply);

  } catch (error) {
    console.error("Rexi processing failed:", error.response?.data || error.message);
  }
});

// ================================================
// SERVER
// ================================================

app.get("/", (req, res) => {
  res.send("Rexi is awake and ready to talk!");
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("Rexi is online!");
  console.log("Conversation library loaded.");
  console.log("Supabase memory:", SUPABASE_URL ? "configured" : "not configured");
});
