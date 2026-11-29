
const http = require("http");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.OPENAI_API_KEY;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SARAH AI</title>
<style>
*{box-sizing:border-box}
body{
margin:0;min-height:100vh;background:#060b16;
color:white;font-family:Arial;
display:flex;align-items:center;justify-content:center;
}
.main{
width:90%;max-width:440px;text-align:center;
padding:30px 20px;background:#111b2d;
border:1px solid #29405c;border-radius:25px;
}
h1{color:#51d9ff;letter-spacing:7px}
.sub{color:#9db5cc;font-size:14px}
.orb{
width:155px;height:155px;margin:40px auto;
border-radius:50%;border:3px solid #51d9ff;
display:flex;align-items:center;justify-content:center;
font-size:60px;color:#51d9ff;
box-shadow:0 0 30px #087fae;
}
.active{animation:pulse 1.2s infinite}
@keyframes pulse{
50%{transform:scale(1.06);box-shadow:0 0 55px #51d9ff}
}
#status{color:#51d9ff;margin:20px}
#reply{
min-height:65px;line-height:1.6;
color:#b8e9d5;margin:20px 0;
}
button{
border:0;border-radius:30px;padding:16px 24px;
margin:8px;font-size:15px;font-weight:bold;
color:white;background:#087fae;
}
#stop{background:#a7354c}
button:disabled{opacity:.5}
</style>
</head>
<body>
<div class="main">
<h1>SARAH AI</h1>
<div class="sub">YOUR PERSONAL VOICE ASSISTANT</div>
<div class="orb" id="orb">✧</div>
<div id="status">SARAH is ready</div>
<div id="reply">Press TALK TO SARAH to begin</div>
<button id="talk" onclick="startVoice()">🎤 TALK TO SARAH</button>
<br>
<button id="stop" onclick="stopAll()">STOP</button>
<p class="sub">Tamil | Tanglish | English</p>
</div>

<script>
let recognition;
let busy=false;
let stopped=false;
let history=[];

const statusText=document.getElementById("status");
const reply=document.getElementById("reply");
const orb=document.getElementById("orb");
const talk=document.getElementById("talk");

function speak(text){
return new Promise(resolve=>{
speechSynthesis.cancel();

const u=new SpeechSynthesisUtterance(text);
const tamil=/[஀-௿]/.test(text);
u.lang=tamil?"ta-IN":"en-IN";

const voices=speechSynthesis.getVoices();
const preferred=voices.find(v=>
/female/i.test(v.name) &&
v.lang.toLowerCase().startsWith(tamil?"ta":"en")
);

if(preferred)u.voice=preferred;

u.onend=resolve;
u.onerror=resolve;
speechSynthesis.speak(u);
});
}

async function askSarah(message){
busy=true;
talk.disabled=true;
statusText.textContent="SARAH is thinking...";
orb.classList.add("active");

try{
const response=await fetch("/chat",{
method:"POST",
headers:{"Content-Type":"application/json"},
body:JSON.stringify({message,history})
});

const data=await response.json();

if(!response.ok)throw new Error(data.error||"AI error");

history.push(
{role:"user",content:message},
{role:"assistant",content:data.reply}
);
history=history.slice(-12);

reply.textContent="SARAH: "+data.reply;
statusText.textContent="SARAH is speaking...";

if(!stopped)await speak(data.reply);

}catch(error){
reply.textContent=error.message;
}finally{
busy=false;
talk.disabled=false;
orb.classList.remove("active");
if(!stopped)statusText.textContent="SARAH is ready";
}
}

function startVoice(){
if(busy)return;

const SpeechRecognition=
window.SpeechRecognition||
window.webkitSpeechRecognition;

if(!SpeechRecognition){
statusText.textContent="Use Google Chrome for voice recognition";
return;
}

stopped=false;
recognition=new SpeechRecognition();
recognition.lang="ta-IN";
recognition.continuous=false;
recognition.interimResults=false;

recognition.onstart=()=>{
statusText.textContent="Listening...";
orb.classList.add("active");
};

recognition.onresult=async(event)=>{
const message=event.results[0][0].transcript;
reply.textContent="You: "+message;
orb.classList.remove("active");
await askSarah(message);
};

recognition.onerror=(event)=>{
statusText.textContent="Microphone: "+event.error;
orb.classList.remove("active");
};

recognition.onend=()=>{
if(!busy)orb.classList.remove("active");
};

try{
recognition.start();
}catch(error){
statusText.textContent="Please try again";
}
}

function stopAll(){
stopped=true;
if(recognition){
try{recognition.abort()}catch(e){}
}
speechSynthesis.cancel();
busy=false;
talk.disabled=false;
orb.classList.remove("active");
statusText.textContent="SARAH stopped";
}
</script>
</body>
</html>`;

const server=http.createServer(async(req,res)=>{
res.setHeader("X-Content-Type-Options","nosniff");

if(req.method==="GET"&&req.url==="/"){
res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});
return res.end(html);
}

if(req.method==="POST"&&req.url==="/chat"){
if(!API_KEY){
res.writeHead(500,{"Content-Type":"application/json"});
return res.end(JSON.stringify({error:"OPENAI_API_KEY missing"}));
}

try{
let body="";
for await(const chunk of req){
body+=chunk;
if(body.length>10000)throw new Error("Message too large");
}

const {message,history=[]}=JSON.parse(body);

if(typeof message!=="string"||!message.trim())
throw new Error("Invalid message");

const safeHistory=Array.isArray(history)
?history.slice(-12).filter(m=>
m&&["user","assistant"].includes(m.role)&&
typeof m.content==="string"
).map(m=>({role:m.role,content:m.content}))
:[];

const ai=await fetch(
"https://api.openai.com/v1/chat/completions",
{
method:"POST",
headers:{
"Content-Type":"application/json",
"Authorization":"Bearer "+API_KEY
},
body:JSON.stringify({
model:"gpt-4o-mini",
messages:[
{
role:"system",
content:
"You are SARAH, a helpful personal voice assistant. "+
"Understand Tamil, Tanglish and English. "+
"Reply in the language used by the user. "+
"Keep answers natural and suitable for speaking aloud. "+
"Your preferred voice personality is female."
},
...safeHistory,
{role:"user",content:message}
]
})
}
);

const result=await ai.json();

if(!ai.ok)
throw new Error(result.error?.message||"OpenAI request failed");

const answer=result.choices?.[0]?.message?.content;

if(!answer)throw new Error("No AI response");

res.writeHead(200,{"Content-Type":"application/json"});
return res.end(JSON.stringify({reply:answer}));

}catch(error){
res.writeHead(500,{"Content-Type":"application/json"});
return res.end(JSON.stringify({error:error.message}));
}
}

res.writeHead(404);
res.end("Not Found");
});

server.listen(PORT,()=>{
console.log("SARAH AI running on port "+PORT);
});
