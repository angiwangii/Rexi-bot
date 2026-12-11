const express = require("express");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

// Magma settings
const MAGMA_WEBHOOK = process.env.MAGMA_WEBHOOK;
const SIGNING_SECRET = process.env.MAGMA_SIGNING_SECRET;

// Del's information
const BOT_ID = "3e724f8683e157b788979da9";
const BOT_USERNAME = "@del-bot-2";

// Normalize messages so different wording and punctuation can be recognized
function normalize(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

// MUSIC ARTISTS AND GENRES
const MUSIC_ARTISTS = {
  "taylor swift": "Pop and Country",
  "billie eilish": "Alternative Pop",
  "lana del rey": "Alternative Pop",
  "deftones": "Alternative Metal",
  "nirvana": "Grunge",
  "slipknot": "Nu-Metal",
  "metallica": "Heavy Metal",
  "mitski": "Indie Rock",
  "melanie martinez": "Alternative Pop",
  "olivia rodrigo": "Pop Rock",
  "radiohead": "Alternative Rock",
  "the weeknd": "R&B and Pop",
  "arctic monkeys": "Indie Rock",
  "tv girl": "Indie Pop",
  "mitski": "Indie Rock",
  "tyler the creator": "Hip-Hop",
  "kanye west": "Hip-Hop",
  "kendrick lamar": "Hip-Hop",
  "linkin park": "Nu-Metal and Alternative Rock",
  "my chemical romance": "Emo and Alternative Rock",
  "green day": "Punk Rock",
  "limp bizkit": "Nu-Metal",
  "soundgarden": "Grunge",
  "black sabbath": "Heavy Metal",
  "system of a down": "Alternative Metal"
};

// ROBLOX GAMES
const ROBLOX_GAMES = {
  "brookhaven": "Brookhaven is a Roblox roleplay game where players can explore a town and create stories.",
  "adopt me": "Adopt Me is a Roblox game about adopting pets, decorating houses, and trading.",
  "dress to impress": "Dress to Impress is a fashion game where players create outfits based on themes.",
  "murder mystery 2": "Murder Mystery 2 is a mystery game where players have different roles.",
  "mm2": "MM2 is short for Murder Mystery 2, a Roblox mystery game.",
  "blox fruits": "Blox Fruits is an adventure game inspired by anime, with abilities and exploration.",
  "doors": "DOORS is a Roblox horror game where players explore rooms and avoid creatures.",
  "dandys world": "Dandy's World is a multiplayer mascot-horror survival game.",
  "regretevator": "Regretevator is a Roblox elevator game with unusual floors and characters.",
  "fisch": "Fisch is a Roblox fishing game where players explore and catch different fish.",
  "pressure": "Pressure is a Roblox horror game set in an underwater facility.",
  "royale high": "Royale High is a fantasy roleplay game with outfits, classes, and exploration.",
  "piggy": "Piggy is a Roblox survival game with puzzles and characters.",
  "tower of hell": "Tower of Hell is an obstacle-course game where players climb challenging towers.",
  "natural disaster survival": "Natural Disaster Survival is a game where players try to survive different disasters."
};

// Find an artist in the message
function findArtist(text) {
  return Object.keys(MUSIC_ARTISTS).find(artist =>
    text.includes(artist)
  );
}

// Find a Roblox game in the message
function findRobloxGame(text) {
  return Object.keys(ROBLOX_GAMES).find(game =>
    text.includes(game)
  );
}

// DEL'S RESPONSE SYSTEM
function chooseReply(originalText) {
  const text = normalize(originalText);

  if (!text) return null;

  // GREETINGS
  if (/\b(hi+|hii+|hello+|hey+|heyy+|heyyy|hiya|heya|howdy|greetings)\b/.test(text)) {
    return "hii :3";
  }

  if (/\b(good morning|morning)\b/.test(text)) {
    return "good morning!! 💗";
  }

  if (/\b(good afternoon)\b/.test(text)) {
    return "good afternoon!!";
  }

  if (/\b(good evening)\b/.test(text)) {
    return "good evening :3";
  }

  // HOW ARE YOU?
  if (
    /\bhow are you\b/.test(text) ||
    /\bhow r u\b/.test(text) ||
    /\bhow are u\b/.test(text) ||
    /\bhow have you been\b/.test(text) ||
    /\bhow are things\b/.test(text)
  ) {
    return "im doing good!! how are you? 💗";
  }

  // THANK YOU
  if (
    /\b(thank you|thanks|ty|thx|tysm|thank u|i appreciate it)\b/.test(text)
  ) {
    return "you're welcome!! 💗";
  }

  // MUSIC ARTISTS
  const artist = findArtist(text);

  if (artist) {
    if (/\b(genre|what genre|music genre|type of music)\b/.test(text)) {
      return `${artist} is usually associated with ${MUSIC_ARTISTS[artist]}!`;
    }

    if (/\b(do you know|know|heard of|who is|who's|about)\b/.test(text)) {
      return `I know ${artist}!! They're associated with ${MUSIC_ARTISTS[artist]}!`;
    }

    return `${artist}!! They're associated with ${MUSIC_ARTISTS[artist]}. Do you listen to them?`;
  }

  // GENERAL MUSIC QUESTIONS
  if (/\b(music|songs|song|artist|artists|singer|band|bands)\b/.test(text)) {
    return "I can recognize some music artists and tell you what genres they're associated with!";
  }

  // ROBLOX GAMES
  const game = findRobloxGame(text);

  if (game) {
    return ROBLOX_GAMES[game];
  }

  if (/\b(roblox|roblox games|games on roblox)\b/.test(text)) {
    return "I know some Roblox games!! You can ask me about games like Dandy's World, Fisch, Doors, and Dress to Impress.";
  }

  // SCIENCE
  if (/\b(gravity|gravitation)\b/.test(text)) {
    return "Gravity is the force that attracts objects with mass toward each other. It's what keeps us on the ground!";
  }

  if (/\b(atom|atoms|molecule|molecules)\b/.test(text)) {
    return "Atoms are tiny building blocks that make up everything around us!";
  }

  if (/\b(photosynthesis)\b/.test(text)) {
    return "Photosynthesis is how plants use sunlight, water, and carbon dioxide to make their own food!";
  }

  if (/\b(science|scientific)\b/.test(text)) {
    return "Science helps us understand how the world works through observations and experiments!";
  }

  // SPACE
  if (/\b(black hole|black holes)\b/.test(text)) {
    return "A black hole is an area in space with gravity so strong that even light cannot escape!";
  }

  if (/\b(planet|planets|solar system)\b/.test(text)) {
    return "Our solar system has eight planets orbiting the Sun. Earth is the third planet!";
  }

  if (/\b(star|stars)\b/.test(text)) {
    return "Stars are huge balls of hot gas that produce light and heat. Our Sun is a star!";
  }

  if (/\b(galaxy|galaxies|milky way)\b/.test(text)) {
    return "The Milky Way is the galaxy we live in. It contains billions of stars!";
  }

  if (/\b(moon|lunar)\b/.test(text)) {
    return "The Moon is Earth's natural satellite. It orbits our planet!";
  }

  if (/\b(sun|sunlight)\b/.test(text)) {
    return "The Sun is the star at the center of our solar system. It provides Earth with light and heat!";
  }

  if (/\b(space|universe|astronomy|astronaut|astronauts)\b/.test(text)) {
    return "Space is HUGE!! There's so much to explore, from planets and stars to distant galaxies.";
  }

  // CONVERSATION
  if (/\b(what are you doing|what are u doing|wyd|whatcha doing)\b/.test(text)) {
    return "just hanging around here :3 what about you?";
  }

  if (/\b(what is your name|whats your name|who are you)\b/.test(text)) {
    return "im Del!! 💗";
  }

  if (/\b(bye|goodbye|see you|cya|later)\b/.test(text)) {
    return "byeee!!";
  }

  if (/\b(i love you|love you|ily)\b/.test(text)) {
    return "awww!! 💗";
  }

  // No random filler replies
  return null;
}

// ONLINE CHECK
app.get("/", (req, res) => {
  res.send("Del is online! 💗");
});

// MAGMA WEBHOOK
app.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    console.log("Magma callback received!");

    try {
      const signature = req.headers["x-webhook-signature"];

      if (!SIGNING_SECRET) {
        console.log("Signing secret missing!");
        return res.sendStatus(500);
      }

      if (!signature) {
        console.log("Signature missing!");
        return res.sendStatus(401);
      }

      const expected = crypto
        .createHmac("sha256", SIGNING_SECRET)
        .update(req.body)
        .digest("hex");

      const received = Buffer.from(signature, "hex");
      const calculated = Buffer.from(expected, "hex");

      if (
        received.length !== calculated.length ||
        !crypto.timingSafeEqual(received, calculated)
      ) {
        console.log("Signature does not match!");
        return res.sendStatus(401);
      }

      console.log("Signature verified!");

      const message = JSON.parse(req.body.toString());

      if (message.test === true) {
        console.log("Test callback successful!");
        return res.sendStatus(200);
      }

      if (typeof message.text !== "string") {
        return res.sendStatus(200);
      }

      console.log("Received message:", message.text);

      const text = message.text.toLowerCase();

      // Only respond when Del is tagged
      const taggedDel =
        text.includes(BOT_ID) ||
        text.includes(BOT_USERNAME.toLowerCase());

      console.log("Del tagged:", taggedDel);

      if (!taggedDel) {
        console.log("Del was not tagged. Ignoring message.");
        return res.sendStatus(200);
      }

      const reply = chooseReply(message.text);

      // Stay quiet if Del doesn't recognize the message
      if (!reply) {
        console.log("No matching topic. Del will stay quiet.");
        return res.sendStatus(200);
      }

      if (!MAGMA_WEBHOOK) {
        console.log("Magma webhook URL missing!");
        return res.sendStatus(500);
      }

      if (!message.channel) {
        console.log("Channel missing from message!");
        return res.sendStatus(200);
      }

      const response = await fetch(MAGMA_WEBHOOK, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          channel: message.channel,
          text: reply
        })
      });

      if (!response.ok) {
        console.log("Magma reply failed:", await response.text());
      } else {
        console.log("Del replied successfully:", reply);
      }

      return res.sendStatus(200);

    } catch (error) {
      console.error("Webhook error:", error);
      return res.sendStatus(500);
    }
  }
);

// START SERVER
app.listen(PORT, () => {
  console.log("Del is online! 💗");
  console.log("Waiting for tagged messages...");
});
