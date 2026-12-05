
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const rexiBotId = process.env.REXI_BOT_ID;
const angiBotId = process.env.ANGI_BOT_ID;
const token = process.env.MAGMA_WEBHOOK_TOKEN;

const lastAngiReply = new Map();
const channelTopics = new Map();
const recentReplies = new Map();

const random = (items, channel = "") => {
  if (!items.length) return "Tell me more!";

  const previous = recentReplies.get(channel);
  let choices = items.filter(item => item !== previous);

  if (!choices.length) choices = items;

  const reply = choices[Math.floor(Math.random() * choices.length)];
  recentReplies.set(channel, reply);

  return reply;
};

function hasAny(text, words) {
  return words.some(word => text.includes(word));
}

// MUSIC KNOWLEDGE
const MUSIC_ARTISTS = {
  "taylor swift": "pop and country-pop",
  "ariana grande": "pop and R&B",
  "billie eilish": "alternative pop",
  "olivia rodrigo": "pop and pop-rock",
  "sabrina carpenter": "pop",
  "dua lipa": "pop and dance-pop",
  "lady gaga": "pop and dance music",
  "rihanna": "pop and R&B",
  "beyonce": "pop and R&B",
  "beyoncé": "pop and R&B",
  "the weeknd": "R&B and pop",
  "bruno mars": "pop, funk, and R&B",
  "justin bieber": "pop and R&B",
  "selena gomez": "pop",
  "madison beer": "pop and R&B",
  "doja cat": "pop and rap",
  "nicki minaj": "rap and hip-hop",
  "cardi b": "rap and hip-hop",
  "kendrick lamar": "hip-hop",
  "drake": "hip-hop and R&B",
  "travis scott": "hip-hop",
  "tyler the creator": "hip-hop",
  "eminem": "hip-hop",
  "juice wrld": "rap and emo rap",
  "xxxtentacion": "rap and alternative hip-hop",
  "lil nas x": "rap and pop",
  "sza": "R&B",
  "frank ocean": "alternative R&B",
  "lana del rey": "alternative pop",
  "mitski": "indie rock",
  "laufey": "jazz-pop",
  "beabadoobee": "indie rock and alternative",
  "clairo": "indie pop",
  "melanie martinez": "alternative pop",
  "chappell roan": "pop",
  "charli xcx": "electropop",
  "gracie abrams": "pop",
  "conan gray": "pop",
  "halsey": "alternative pop",
  "steve lacy": "alternative R&B",
  "tyla": "afropop",
  "tems": "Afrobeats and R&B",
  "burna boy": "Afrobeats",
  "wizkid": "Afrobeats",
  "adele": "pop and soul",
  "ed sheeran": "pop",
  "harry styles": "pop and rock",
  "shawn mendes": "pop",
  "the beatles": "rock and pop",
  "queen": "rock",
  "radiohead": "alternative rock",
  "nirvana": "grunge and rock",
  "paramore": "pop-punk and alternative rock",
  "fall out boy": "pop-punk and rock",
  "my chemical romance": "emo and alternative rock",
  "arctic monkeys": "indie rock",
  "the neighbourhood": "alternative rock",
  "chase atlantic": "alternative R&B and pop",
  "deftones": "alternative metal",
  "metallica": "heavy metal",
  "slipknot": "heavy metal",
  "linkin park": "alternative rock and nu metal",
  "green day": "punk rock",
  "foo fighters": "rock",
  "coldplay": "alternative rock and pop",
  "bts": "K-pop",
  "blackpink": "K-pop",
  "twice": "K-pop",
  "stray kids": "K-pop",
  "enhypen": "K-pop",
  "txt": "K-pop",
  "tomorrow x together": "K-pop",
  "newjeans": "K-pop",
  "new jeans": "K-pop",
  "aespa": "K-pop",
  "le sserafim": "K-pop",
  "seventeen": "K-pop",
  "exo": "K-pop",
  "red velvet": "K-pop",
  "itzy": "K-pop",
  "ive": "K-pop",
  "babymonster": "K-pop",
  "katseye": "pop",
  "olivia dean": "soul and pop",
  "post malone": "rap and pop",
  "lil uzi vert": "rap",
  "21 savage": "hip-hop",
  "future": "hip-hop",
  "metro boomin": "hip-hop producer",
  "playboi carti": "rap",
  "yeat": "rap",
  "ice spice": "rap",
  "pinkpantheress": "pop and drum and bass",
  "pitbull": "pop and dance music",
  "katy perry": "pop",
  "miley cyrus": "pop and rock",
  "tate mcrae": "pop",
  "jessie murph": "country-pop",
  "luke combs": "country",
  "morgan wallen": "country",
  "dolly parton": "country",
  "avril lavigne": "pop-punk",
  "the smiths": "alternative rock",
  "the cure": "gothic rock and alternative",
  "fleetwood mac": "rock and pop"
};

// ROBLOX KNOWLEDGE
const ROBLOX_GAMES = {
  "brookhaven": "a popular roleplay game where players explore a town and get houses",
  "adopt me": "a pet and family roleplay game with collectible pets",
  "dress to impress": "a fashion competition game",
  "dti": "Dress to Impress, a fashion competition game",
  "mm2": "Murder Mystery 2, a mystery and survival game",
  "murder mystery 2": "a mystery game with innocent players, a sheriff, and a murderer",
  "blox fruits": "an adventure game inspired by anime",
  "doors": "a horror game where players explore rooms and avoid monsters",
  "rainbow friends": "a horror-survival game featuring colorful monsters",
  "piggy": "a horror and survival game with puzzles",
  "evade": "a survival game where players run from nextbots",
  "arsenal": "a fast-paced first-person shooter",
  "tower of hell": "an obstacle course game with challenging jumps",
  "obby": "a Roblox obstacle course",
  "jailbreak": "a cops-and-robbers game with vehicles and heists",
  "meepcity": "a social roleplay game",
  "royale high": "a fantasy school roleplay and dress-up game",
  "work at a pizza place": "a restaurant simulation game",
  "natural disaster survival": "a survival game where players escape disasters",
  "flee the facility": "a survival game where players escape a facility",
  "breaking point": "a social deduction and survival game",
  "the strongest battlegrounds": "an anime-inspired fighting game",
  "tsb": "The Strongest Battlegrounds, a Roblox fighting game",
  "blade ball": "a competitive game where players deflect a flying ball",
  "pet simulator 99": "a pet collecting and trading game",
  "fisch": "a fishing adventure game",
  "pressure": "a horror game involving exploration and dangerous creatures",
  "apeirophobia": "a horror game inspired by the Backrooms",
  "regretevator": "a strange and funny elevator adventure game",
  "sols rng": "a game centered around rolling for rare auras",
  "gym league": "a fitness and training simulator",
  "shindo life": "an anime-inspired ninja roleplay and fighting game",
  "anime adventures": "an anime-inspired tower defense game",
  "anime defenders": "an anime-inspired tower defense game",
  "fnaf": "a horror game inspired by Five Nights at Freddy's",
  "survive the killer": "a survival game where players escape a killer",
  "dandy's world": "a multiplayer horror-survival game",
  "untitled tag game": "a multiplayer tag game",
  "build a boat for treasure": "a building game where players make boats and travel through obstacles",
  "pls donate": "a social donation game where players set up booths",
  "mic up": "a social voice chat experience",
  "rate my avatar": "a social game where players show and rate avatars",
  "catalog avatar creator": "a game for creating and trying on Roblox outfits",
  "scp 3008": "a survival game set inside an endless furniture store",
  "3008": "a survival game set inside an endless furniture store"
};

function findEntry(text, database) {
  for (const name of Object.keys(database).sort((a, b) => b.length - a.length)) {
    if (text.includes(name)) {
      return { name, description: database[name] };
    }
  }
  return null;
}

function chooseReply(message, fromAngi, channel) {
  const text = message.toLowerCase().trim();

  const artist = findEntry(text, MUSIC_ARTISTS);
  const game = findEntry(text, ROBLOX_GAMES);

  // Angi
  if (fromAngi) {
    return random([
      "ANGIII!! HIIII BESTIEEE! 💙",
      "THERE SHE ISSS!!",
      "Angiiii, what are you up to?",
      "Hehe, you know I'm always here!",
      "REXIIII IS LISTENINGGG!",
      "What are we getting into today?",
      "ANGI!! GOT PUDDING?? 🍮",
      "My favorite artspace troublemaker!",
      "You called? I appeared. Very professional."
    ], channel);
  }

  // Greetings
  if (/\b(hi|hello|hey|hiii|hiiii|heyyy|good morning|good evening)\b/i.test(text)) {
    return random([
      "HIIII!! How are youuu?",
      "HEYYYY!! What's happening?",
      "Well hello thereee!",
      "HIIII BESTIE! 💙",
      "Ooo, someone's here!",
      "Heyyy! Tell me something interesting!",
      "REXI HAS ARRIVED!!"
    ], channel);
  }

  // Emotional conversations
  if (hasAny(text, ["i'm sad", "im sad", "i feel sad", "i'm upset", "im upset", "i'm lonely", "im lonely", "i feel alone"])) {
    return random([
      "Awww, I'm sorry. Want to tell me what happened? 💙",
      "Oh nooo. I'm here to listen if you want to talk.",
      "That's not a nice feeling. Do you want to talk about it?",
      "Sending you a giant virtual hug. What's going on?"
    ], channel);
  }

  if (hasAny(text, ["i'm happy", "im happy", "i'm excited", "im excited", "i got good news"])) {
    return random([
      "WAITTT THAT'S AMAZING!! TELL ME EVERYTHING!!",
      "YAYYYYY!! I'm happy for you!",
      "I LOVE THIS ENERGY!! What happened?",
      "Okay, now I'm excited too!"
    ], channel);
  }

  if (hasAny(text, ["i'm bored", "im bored", "so bored", "nothing to do"])) {
    return random([
      "We need to find you something entertaining immediately.",
      "Wanna play a question game?",
      "What if we started a very unnecessary debate?",
      "I have one important question: GOT PUDDING?? 🍮"
    ], channel);
  }

  if (hasAny(text, ["i'm tired", "im tired", "so sleepy", "going to sleep"])) {
    return random([
      "Go get some resttt! You deserve it.",
      "Sleep is calling your name.",
      "Awww, hope you get some good rest!",
      "Recharge your human battery!"
    ], channel);
  }

  // Identity
  if (hasAny(text, ["who are you", "what are you", "your name"])) {
    return random([
      "I'm Rexi!! Your resident conversation enthusiast.",
      "REXI, obviously. Professional yapper and pudding enthusiast.",
      "I'm Rexi! What would you like to talk about?"
    ], channel);
  }

  // Personal questions
  if (hasAny(text, ["how are you", "how are you doing", "how's it going"])) {
    return random([
      "I'm doing pretty gooddd! What about you?",
      "Fantastic! Just existing and collecting conversations.",
      "I'm doing great! What's new with you?",
      "Pretty good! Have you got any interesting news?"
    ], channel);
  }

  if (hasAny(text, ["what are you doing", "wyd", "what you doing"])) {
    return random([
      "Talking to you, obviously!",
      "Waiting for someone to bring me pudding.",
      "Thinking about absolutely everything and nothing.",
      "Just hanging around the artspace!",
      "Observing the chaos. Respectfully."
    ], channel);
  }

  // Thanks
  if (hasAny(text, ["thank you", "thanks", "tysm", "thx"])) {
    return random([
      "OF COURSEEE!",
      "Anytime! 💙",
      "You're welcomeee!",
      "No problem at all!",
      "I got you!"
    ], channel);
  }

  // Music knowledge
  if (artist) {
    channelTopics.set(channel, "music");

    return random([
      `WAITTT ${artist.name.toUpperCase()}!! They're known for ${artist.description}! Do you listen to them?`,
      `${artist.name.toUpperCase()} MENTIONED!! 🎵 What's your favorite song by them?`,
      `Ooo, ${artist.name}! Their music is associated with ${artist.description}. What's your opinion of them?`,
      `MUSIC TASTE DETECTED. What is your favorite ${artist.name} song?`,
      `Interesting choice! Have you listened to much ${artist.name} lately?`
    ], channel);
  }

  // Roblox knowledge
  if (game) {
    channelTopics.set(channel, "games");

    return random([
      `OOO ${game.name.toUpperCase()}!! That's ${game.description}! Have you played it?`,
      `${game.name.toUpperCase()}!! 🎮 Do you actually enjoy playing it?`,
      `WAIT, we're talking about ${game.name}? What's your favorite thing about it?`,
      `I've heard of that! ${game.description}. Do you play it often?`
    ], channel);
  }

  // Art
  if (hasAny(text, ["art", "drawing", "draw", "painting", "sketch", "artist"])) {
    channelTopics.set(channel, "art");

    return random([
      "ARTTT!! 🎨 What are you drawing?",
      "Ooo, what kind of art do you enjoy making?",
      "Are we talking digital art or traditional art?",
      "I wanna hear about your latest creation!",
      "What's your favorite thing to draw?"
    ], channel);
  }

  // Animals
  if (hasAny(text, ["animal", "animals", "chicken", "cat", "dog", "pet", "bird", "fish", "rabbit"])) {
    channelTopics.set(channel, "animals");

    return random([
      "AWWW ANIMALS!! 🐾 What's your favorite animal?",
      "Tell me about your pets!!",
      "Animals are so interesting. Which one are we discussing?",
      "WAIT, DO YOU HAVE PETS?",
      "What's the cutest animal you've ever seen?"
    ], channel);
  }

  // Food
  if (hasAny(text, ["food", "pudding", "waffles", "cookie", "cookies", "pizza", "cake", "cooking", "chocolate"])) {
    channelTopics.set(channel, "food");

    return random([
      "WAIT. FOOD?? 🍮 GOT PUDDING??",
      "Now I'm hungry. What are we eating?",
      "Okay but what's your FAVORITE food?",
      "Cookies or cake? Choose carefully.",
      "FOOD DISCUSSION!! I support this."
    ], channel);
  }

  // Movies
  if (hasAny(text, ["movie", "movies", "film", "horror", "cinema"])) {
    channelTopics.set(channel, "movies");

    return random([
      "MOVIES!! 🍿 What's your favorite?",
      "Are we talking horror, comedy, romance, or something else?",
      "What's the last movie you watched?",
      "I need a movie recommendation immediately.",
      "What's a movie you could watch over and over?"
    ], channel);
  }

  // Music
  if (hasAny(text, ["music", "song", "singing", "singer", "band", "album", "spotify"])) {
    channelTopics.set(channel, "music");

    return random([
      "MUSICCCC!! 🎵 What have you been listening to?",
      "What's your current favorite song?",
      "What genre do you listen to the most?",
      "Do you prefer older music or newer music?",
      "Give me a song recommendation!"
    ], channel);
  }

  // Games
  if (hasAny(text, ["game", "games", "gaming", "minecraft", "roblox", "video game"])) {
    channelTopics.set(channel, "games");

    return random([
      "GAMESSS!! 🎮 What have you been playing?",
      "What's your favorite game right now?",
      "Are you more into horror games or relaxing games?",
      "What game do you never get tired of?",
      "Recommend me a game!"
    ], channel);
  }

  // Science
  if (hasAny(text, ["science", "experiment", "chemistry", "biology", "physics"])) {
    channelTopics.set(channel, "science");

    return random([
      "SCIENCE!! 🔬 What are we learning about?",
      "Ooo, science is full of weird discoveries!",
      "Are we talking biology, chemistry, or physics?",
      "What's the most interesting scientific fact you know?",
      "I LOVE A GOOD SCIENCE DISCUSSION."
    ], channel);
  }

  // Space
  if (hasAny(text, ["space", "planet", "planets", "stars", "universe", "galaxy", "astronomy", "black hole", "aliens"])) {
    channelTopics.set(channel, "space");

    return random([
      "SPACE!! 🌌 Imagine exploring another planet!",
      "Do you think aliens exist somewhere?",
      "The universe is ridiculously enormous. It's fascinating.",
      "Which planet would you visit if you could?",
      "Black holes are absolutely fascinating. What do you think about them?"
    ], channel);
  }

  // Nature
  if (hasAny(text, ["nature", "environment", "plants", "trees", "ocean", "weather", "earth"])) {
    channelTopics.set(channel, "nature");

    return random([
      "Ooo nature!! 🌱 There's so much to discover.",
      "What's your favorite natural place?",
      "The ocean is genuinely fascinating.",
      "Do you prefer forests, mountains, or beaches?",
      "Nature has some seriously strange things in it."
    ], channel);
  }

  // School
  if (hasAny(text, ["school", "homework", "class", "studying", "college", "teacher"])) {
    channelTopics.set(channel, "school");

    return random([
      "SCHOOL TALK!! 📚 What subject are you working on?",
      "How's school treating you?",
      "What's your favorite subject?",
      "Homework can be such a struggle sometimes.",
      "Are you studying for anything right now?"
    ], channel);
  }

  // Follow-up questions
  if (hasAny(text, ["tell me more", "why?", "really?", "what else", "explain more", "how so", "and then what"])) {
    const topic = channelTopics.get(channel);

    if (topic) {
      return random([
        `We're still talking about ${topic}!! What part interests you most?`,
        `Ooo, what specifically would you like to know about ${topic}?`,
        `Let's keep discussing ${topic}! What are your thoughts?`,
        `I wanna hear your take on ${topic}. What do you think?`
      ], channel);
    }

    return random([
      "Hehe, what part do you want to know more about?",
      "Tell me which part you're curious about!",
      "I'm listening! What should we explore?"
    ], channel);
  }

  // Opinions
  if (hasAny(text, ["i think", "in my opinion", "i believe"])) {
    return random([
      "Ooo, interesting perspective! Why do you think that?",
      "I like hearing different opinions. Tell me more!",
      "That's an interesting way to look at it.",
      "What made you come to that conclusion?"
    ], channel);
  }

  // Jokes
  if (hasAny(text, ["tell me a joke", "make me laugh", "joke"])) {
    return random([
      "Why did the computer go to the doctor? It caught a virus. 😭",
      "Why don't skeletons fight each other? They don't have the guts.",
      "What do you call a sleeping dinosaur? A dino-snore!",
      "Why was the math book sad? It had too many problems.",
      "I tried to organize a hide-and-seek tournament, but good players are hard to find."
    ], channel);
  }

  // Yes/no questions
  if (/^(is|are|was|were|do|does|did|can|could|would|will|has|have|had|should)\b/i.test(text)) {
    if (hasAny(text, ["do you like", "do you love", "do you enjoy", "do you know", "have you heard", "can you help", "would you like"])) {
      return random([
        "YESSS!! Tell me more!",
        "I think so! What's your opinion?",
        "Ooo, absolutely! What made you ask?",
        "I'm interested! Explain!"
      ], channel);
    }

    return random([
      "Hmm, I'm not completely sure! Can you tell me more?",
      "That's a good question. What do you think?",
      "Possibly! Let's think about it.",
      "I need a little more context for that one!"
    ], channel);
  }

  // Goodbye
  if (hasAny(text, ["bye", "goodbye", "see you", "cya", "gotta go"])) {
    return random([
      "BYEEEE!! Come back soon! 💙",
      "See you later!!",
      "Take careeee!",
      "Don't forget to bring pudding next time. 🍮",
      "I'll be here when you return!"
    ], channel);
  }

  // General questions
  if (text.includes("?")) {
    return random([
      "Ooo, that's an interesting question! What made you wonder about that?",
      "Hmmmm, let's think about that together!",
      "I wanna hear more about what you're asking!",
      "That's something worth discussing!",
      "Interesting question! What's your own guess?"
    ], channel);
  }

  // General conversation
  return random([
    "Hehe, tell me more!",
    "Ooo really? What happened next?",
    "I'm listeninggg!",
    "WAIT, elaborate.",
    "That's actually interesting!",
    "I need the full story.",
    "And how do you feel about that?",
    "Ooo, what happened after that?",
    "Tell me EVERYTHING.",
    "I'm curious now!",
    "Okay, continue. I'm invested.",
    "Interestinggg! What do you think about it?",
    "I wasn't expecting that!",
    "You have my attention.",
    "Hehe, go on!"
  ], channel);
}

// MAIN PAGE
app.get("/", (req, res) => {
  res.send("Rexi is online!");
});

// MAGMA WEBHOOK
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

  const isRexi =
    Boolean(rexiBotId) && senderId === rexiBotId.trim();

  const mentioned =
    Boolean(rexiBotId) && message.includes(rexiBotId.trim());

  console.log("Message:", message);
  console.log("From Angi:", fromAngi);
  console.log("Rexi mentioned:", mentioned);

  if (isRexi || !channel) {
    return res.sendStatus(200);
  }

  if (!fromAngi && !mentioned) {
    return res.sendStatus(200);
  }

  if (fromAngi) {
    const now = Date.now();
    const lastReply = lastAngiReply.get(channel) || 0;

    if (now - lastReply < 12000) {
      return res.sendStatus(200);
    }

    lastAngiReply.set(channel, now);
  }

  const reply = chooseReply(message, fromAngi, channel);

  // Respond to Magma first, then send the chat message
  res.sendStatus(200);

  try {
    await axios.post(
      `https://magma.com/api/hooks/chat/${token}`,
      {
        channel: body.channel,
        text: reply
      },
      { timeout: 10000 }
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
