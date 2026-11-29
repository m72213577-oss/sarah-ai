const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json());

// Show Sarah AI Chat Interface
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Sarah AI Chat API
app.post("/chat", async (req, res) => {
  try {
    const { message } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Message is required"
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "OPENAI_API_KEY is missing in Render"
      });
    }

    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const response = await openai.responses.create({
      model: "gpt-4.1-mini",
      instructions:
        "You are SARAH, a friendly and helpful AI assistant. Reply naturally in Tamil or English according to the user's language.",
      input: message.trim()
    });

    res.json({
      reply: response.output_text ||
        "மன்னிக்கவும், இப்போது பதில் கிடைக்கவில்லை."
    });

  } catch (error) {
    console.error("SARAH Error:", error);

    res.status(500).json({
      error: "SARAH could not generate a response. Please try again."
    });
  }
});

// Start Server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("SARAH AI Server running on port " + PORT);
});
