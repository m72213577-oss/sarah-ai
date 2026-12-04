
const http = require("http");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = "gemini-3.5-flash-lite";
const SARAH_PERSONALITY = `
You are SARAH, a powerful and confident female AI assistant.
Speak in a deep, calm, clear and confident style.
Be intelligent, direct and precise.
Respond naturally in Tamil, Tanglish or English.
Avoid unnecessary words.
Maintain a sophisticated futuristic AI personality.
`;
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SARAH AI</title>
<style>
*{box-sizing:border-box}
body{
 margin:0;min-height:100vh;background:#080b16;color:white;
 font-family:Arial,sans-serif;display:flex;
 justify-content:center;align-items:center;
}
.container{text-align:center;width:90%;max-width:420px}
h1{letter-spacing:7px;color:#8bdcff}
.orb{
 width:175px;height:175px;border-radius:50%;
 margin:45px auto;background:radial-gradient(circle,#b9f4ff,#2384c7,#10152d 70%);
 box-shadow:0 0 45px #168bdc,0 0 90px #124c9c;
 animation:pulse 2s infinite alternate;
}
@keyframes pulse{to{transform:scale(1.08);box-shadow:0 0 65px #39caff}}
button,select{
 padding:14px 22px;border:1px solid #55bde9;
 border-radius:25px;background:#101d32;color:white;
 margin:8px;font-size:15px;
}
button{cursor:pointer}
#status{color:#9adcf8;min-height:25px;margin:20px}
.orb.idle {
  animation: pulse 2s infinite alternate;
}

.orb.listening {
  animation: pulse 0.5s infinite alternate;
  box-shadow: 0 0 60px #00eaff;
}

.orb.speaking {
  animation: pulse 0.8s infinite alternate;
  box-shadow: 0 0 60px #a855f7;
}
</style>
</head>
<body>
<div class="container">
<h1>SARAH AI</h1>
<div class="orb"></div>
<p>YOUR PERSONAL VOICE ASSISTANT</p>
<select id="language">
<option value="ta-IN">Tamil</option>
<option value="en-IN">English / Tanglish</option>
</select>
<br>
<button id="talk">TALK TO SARAH</button>
<button id="stop">STOP</button>
<p id="status">Ready to listen</p>
</div>

<script>
const statusText=document.getElementById("status");
const talk=document.getElementById("talk");
const stop=document.getElementById("stop");
const language=document.getElementById("language");
const orb = document.querySelector(".orb");

let history = [];

try {
  history = JSON.parse(
    localStorage.getItem("sarahHistory") || "[]"
  );
} catch (error) {
  history = [];
}
let recognition=null;
let active=false;

const SpeechRecognition =
 window.SpeechRecognition || window.webkitSpeechRecognition;


function speak(text) {
  speechSynthesis.cancel();

  const msg = new SpeechSynthesisUtterance(text);

  const lang = /[\u0B80-\u0BFF]/.test(text)
    ? "ta-IN"
    : "en-IN";

  msg.lang = lang;

  const voices = speechSynthesis.getVoices();

  const femaleVoice = voices.find(v =>
    /female|woman|zira|samantha/i.test(v.name) &&
    v.lang.toLowerCase().startsWith(lang.slice(0, 2))
  );

  const selectedVoice = femaleVoice || voices.find(
  v => v.lang.toLowerCase() === lang.toLowerCase()
);

  if (selectedVoice) {
    msg.voice = selectedVoice;
  }

  msg.rate = 0.95;
  msg.pitch = 1.0;
  msg.volume = 1;

  speechSynthesis.speak(msg);
}


async function askSarah(message){
 statusText.textContent="SARAH is thinking...";

 try{
  const response=await fetch("/chat",{
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({message,history})
  });

  const data=await response.json();

  if(!response.ok) throw new Error(data.error||"API error");

  const answer=data.reply;
  history.push({role:"user",text:message});
  history.push({role:"assistant",text:answer});

  if(history.length>20) history=history.slice(-20);
  localStorage.setItem("sarahHistory", JSON.stringify(history));

  statusText.textContent="SARAH is speaking...";
  speak(answer);
  statusText.textContent="Ready to listen";

 }catch(error){
  statusText.textContent="Error: "+error.message;
 }
}

if(SpeechRecognition){
 recognition=new SpeechRecognition();
 recognition.continuous=false;
 recognition.interimResults=false;

 recognition.onresult=async(event)=>{
  const message=event.results[0][0].transcript;
  statusText.textContent="You said: "+message;
  await askSarah(message);
 };

 recognition.onerror=(event)=>{
  statusText.textContent="Microphone error: "+event.error;
 };

 recognition.onend=()=>{
  if(active) statusText.textContent="Ready to listen";
 };
}else{
 statusText.textContent="Speech recognition is not supported. Try Chrome.";
}

talk.onclick=()=>{
 if(!recognition){
  statusText.textContent="Speech recognition unavailable";
  return;
 }

 speechSynthesis.cancel();
 active=true;
 recognition.lang=language.value;
 statusText.textContent="Listening...";
 recognition.start();
};

stop.onclick=()=>{
 active=false;
 if(recognition) recognition.stop();
 speechSynthesis.cancel();
 statusText.textContent="Stopped";
};
</script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
  }

  if (req.method === "POST" && req.url === "/chat") {
    if (!API_KEY) {
      res.writeHead(500, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "GEMINI_API_KEY is missing in Render." }));
    }

    let body = "";

    req.on("data", chunk => {
      body += chunk;
      if (body.length > 100000) req.destroy();
    });

    req.on("end", async () => {
      try {
        const { message, history = [] } = JSON.parse(body);

        if (!message || typeof message !== "string") {
          throw new Error("Message is required.");
        }

        const conversation = history.slice(-12).map(item =>
          (item.role === "assistant" ? "SARAH: " : "User: ") + item.text
        ).join("\\n");

        const prompt = `
You are SARAH, a helpful personal AI voice assistant.
Your preferred voice personality is female, calm, friendly and intelligent.
Understand Tamil, Tanglish and English.
Reply in the same language the user uses.
Keep replies natural and suitable for speaking aloud.
Do not use markdown, tables or long lists unless necessary.
Never claim you performed an action you did not perform.

Conversation:
${conversation}

User: ${message}
SARAH:
`;

        const apiResponse = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/interactions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": API_KEY
            },
            body: JSON.stringify({
              model: MODEL,
              input: SARAH_PERSONALITY + "\n\nUser: " + prompt
            })
          }
        );

        const data = await apiResponse.json();

        if (!apiResponse.ok) {
          throw new Error(data.error?.message || "Gemini API request failed.");
        }

        const reply =
          data.output_text ||
          (data.steps || [])
            .filter(step => step.type === "model_output")
            .flatMap(step => step.content || [])
            .filter(item => item.type === "text")
            .map(item => item.text)
            .join("");

        if (!reply) throw new Error("Gemini returned an empty response.");

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ reply }));

      } catch (error) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: error.message }));
      }
    });

    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log("SARAH AI running on port " + PORT);
});

