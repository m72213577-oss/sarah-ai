
const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const app = express();

app.use(cors());
app.use(express.json());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

app.get("/", (req, res) => {
  res.send("SARAH AI Backend is running!");
});

app.post("/chat", async (req, res) => {
  try {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({
        error: "Message is required"
      });
    }

    const response = await openai.responses.create({
      model: "gpt-4.1-mini",
      instructions:
        "You are SARAH, a helpful AI assistant. Reply naturally in Tamil or English according to the user's language.",
      input: message
    });

    res.json({
      reply: response.output_text
    });

  } catch (error) {
    console.error("SARAH Error:", error.message);

    res.status(500).json({
      error: "SARAH could not generate a response."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("SARAH AI Server running on port " + PORT);
});
