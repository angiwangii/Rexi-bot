
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const rexiBotId = process.env.REXI_BOT_ID;
const angiBotId = process.env.ANGI_BOT_ID;
const token = process.env.MAGMA_WEBHOOK_TOKEN;

const lastAngiReply = new Map();
const channelTopics = new Map();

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
  "tyler, the creator": "hip-hop",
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
  "h.e.r.": "R&B",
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
  "sza": "R&B",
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
  "taylor dayne": "pop",
  "avril lavigne": "pop-punk",
  "the smiths": "alternative rock",
  "the cure": "gothic rock and alternative",
  "fleetwood mac": "rock and pop",
  "bts": "K-pop"
};

// ROBLOX GAME KNOWLEDGE
const ROBLOX_GAMES = {
  "brookhaven": "a popular roleplay game where players explore a town, get houses, and roleplay",
  "adopt me": "a pet and family roleplay game where players collect and trade pets",
  "dress to impress": "a fashion game where players create outfits for different themes",
  "dti": "Dress to Impress, a fashion competition game",
  "mm2": "Murder Mystery 2, a game about solving mysteries and surviving",
  "murder mystery 2": "a mystery game with innocent players, a sheriff, and a murderer",
  "blox fruits": "an adventure game inspired by anime, with abilities and exploration",
  "doors": "a horror game where players explore rooms and avoid monsters",
  "rainbow friends": "a horror-survival game featuring colorful monsters",
  "piggy": "a horror and survival game with puzzles",
  "evade": "a survival game where players run from dangerous nextbots",
  "arsenal": "a fast-paced first-person shooter game",
  "tower of hell": "an obstacle course game with challenging jumps",
  "obby": "a Roblox obstacle course",
  "jailbreak": "a cops-and-robbers game with vehicles and heists",
  "meepcity": "a social roleplay game",
  "royale high": "a fantasy school roleplay and dress-up game",
  "work at a pizza place": "a restaurant simulation game",
  "natural disaster survival": "a survival game where players try to escape disasters",
  "flee the facility": "a survival game where players escape a facility",
  "breaking point": "a social deduction and survival game",
  "the strongest battlegrounds": "a fighting game inspired by anime",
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
  "anime adventures": "a tower defense game inspired by anime",
  "anime defenders": "an anime-inspired tower defense game",
  "fnaf": "Five Nights at Freddy's-inspired horror gameplay",
  "survive the killer": "a survival game where players escape a killer",
  "dandy's world": "a multiplayer horror-survival game",
  "piggy": "a horror and puzzle survival game",
  "untitled tag game": "a multiplayer tag game",
  "build a boat for treasure": "a building game where players make boats and travel through obstacles",
  "pls donate": "a social donation game where players set up booths",
  "mic up": "a social voice chat experience",
  "rate my avatar": "a social game where players show and rate avatars",
  "catalog avatar creator": "a game for creating and trying on Roblox outfits",
  "scp 3008": "a survival game set inside an endless furniture store",
  "3008": "a survival game set inside an endless furniture store"
};

function hasAny(text, words) {
  return words.some(word => text.includes(word));
}

function findMusicArtist(text) {
  const normalized = text.toLowerCase();

  for (const artist of Object.keys(MUSIC_ARTISTS)) {
    if (normalized.includes(artist)) {
      return {
        name: artist,
        genre: MUSIC_ARTISTS[artist]
      };
    }
  }

  return null;
}

function findRobloxGame(text) {
  const normalized = text.toLowerCase();

  for (const game of Object.keys(ROBLOX_GAMES)) {
    if (normalized.includes(game)) {
      return {
        name: game,
        description: ROBLOX_GAMES[game]
      };
    }
  }

  return null;
}

function answerYesNo(text, artist, game) {
  const lower = text.toLowerCase();

  // Questions about recognizing artists
  if (artist && hasAny(lower, [
    "do you know",
    "have you heard of",
    "who is",
    "is",
    "do you listen to"
  ])) {
    return `YESSS!! I know ${artist.name}! They're known for ${artist.genre}! 🎵`;
  }

  // Questions about recognizing Roblox games
  if (game && hasAny(lower, [
    "do you know",
    "have you played",
    "is",
    "what is",
    "do you play"
  ])) {
    return `YESSS!! ${game.name} is ${game.description}! 🎮`;
  }

  // Basic yes/no question patterns
  if (/^(is|are|was|were|do|does|did|can|could|would|will|has|have|had|should)\b/i.test(lower)) {
    if (hasAny(lower, [
      "are you okay",
      "are you happy",
      "do you like",
      "do you love",
      "do you enjoy",
      "do you know",
      "have you heard",
      "can you help",
      "can you talk",
      "do you want",
      "would you like"
    ])) {
      return "YESSS!! 💙";
    }

    return "Hmmmm, I'm not completely sure! Tell me a little more so I can answer properly!";
  }

  return null;
}

function chooseReply(message, fromAngi, channel) {
  const text = message.toLowerCase();

  const artist = findMusicArtist(text);
  const game = findRobloxGame(text);

  // Greetings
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

  // Music artist recognition
  if (artist) {
    channelTopics.set(channel, "music");

    return `WAITTT, ${artist.name.toUpperCase()}!! 🎵 They're known for ${artist.genre}! Do you listen to them?`;
  }

  // Roblox game recognition
  if (game) {
    channelTopics.set(channel, "games");

    return `OOO ${game.name.toUpperCase()}!! 🎮 That's ${game.description}! Have you played it?`;
  }

  // Yes/no questions
  const yesNoReply = answerYesNo(text, artist, game);

  if (yesNoReply) {
    return yesNoReply;
  }

  // Follow-up conversation
  if (hasAny(text, [
    "tell me more",
    "why?",
    "really?",
    "what about that",
    "what else",
    "explain more"
  ])) {
    const topic = channelTopics.get(channel);

    if (topic) {
      return `Ooo, we're still talking about ${topic}! Tell me what you think about it!`;
    }

    return "Hehe, what part do you want to know more about?";
  }

  // Art and drawing
  if (hasAny(text, [
    "art",
    "drawing",
    "draw",
    "painting",
    "sketch",
    "artist"
  ])) {
    channelTopics.set(channel, "art and drawing");
    return "OOO ART!! 🎨 What are you drawing? I wanna hear about it!";
  }

  // Animals
  if (hasAny(text, [
    "animal",
    "animals",
    "chicken",
    "cat",
    "dog",
    "pet",
    "bird",
    "fish",
    "rabbit"
  ])) {
    channelTopics.set(channel, "animals");
    return "AWWW ANIMALS!! 🐾 What kind of animals are we talking about?";
  }

  // Music
  if (hasAny(text, [
    "music",
    "song",
    "singing",
    "singer",
    "band",
    "album",
    "spotify"
  ])) {
    channelTopics.set(channel, "music");
    return "MUSICCCC!! 🎵 What songs have you been listening to lately?";
  }

  // Movies
  if (hasAny(text, [
    "movie",
    "movies",
    "film",
    "horror",
    "cinema"
  ])) {
    channelTopics.set(channel, "movies");
    return "MOVIES!! 🍿 What's your favorite one? I wanna know!";
  }

  // Games
  if (hasAny(text, [
    "game",
    "games",
    "gaming",
    "minecraft",
    "roblox",
    "video game"
  ])) {
    channelTopics.set(channel, "games");
    return "GAMESSS!! 🎮 What have you been playing?";
  }

  // Food
  if (hasAny(text, [
    "food",
    "pudding",
    "waffles",
    "cookie",
    "cookies",
    "pizza",
    "cake",
    "cooking"
  ])) {
    channelTopics.set(channel, "food");
    return "WAIT. FOOD?? 🍮 GOT PUDDING?? Tell me what we're eating!";
  }

  // Science
  if (hasAny(text, [
    "science",
    "experiment",
    "chemistry",
    "biology",
    "physics"
  ])) {
    channelTopics.set(channel, "science");
    return "SCIENCE!! 🔬 That's interesting! What are we learning about?";
  }

  // Space
  if (hasAny(text, [
    "space",
    "planet",
    "planets",
    "stars",
    "universe",
    "galaxy",
    "astronomy"
  ])) {
    channelTopics.set(channel, "space");
    return "SPACE!! 🌌 Imagine exploring another planet. Which one would you visit?";
  }

  // Nature
  if (hasAny(text, [
    "nature",
    "environment",
    "plants",
    "trees",
    "ocean",
    "weather",
    "earth"
  ])) {
    channelTopics.set(channel, "nature");
    return "Ooo nature!! 🌱 There's so much to discover. What got you interested?";
  }

  // School
  if (hasAny(text, [
    "school",
    "homework",
    "class",
    "studying",
    "college",
    "teacher"
  ])) {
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

// Main page
app.get("/", (req, res) => {
  res.send("Rexi is online!");
});

// Magma webhook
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

  // Reply automatically to Angi or when a human mentions Rexi
  if (!fromAngi && !mentioned) {
    return res.sendStatus(200);
  }

  // Prevent endless bot-to-bot conversations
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

  // Respond to Magma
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
