const express = require("express");

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Rexi is online!");
});

app.post("/webhook", (req, res) => {
  console.log("Magma message received:", req.body);
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Rexi is running on port ${PORT}`);
});
