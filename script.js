const PILLARS = [
  { name: "Assignment", emoji: "📝", color: "#ff6b6b", roast: "NOOB! Couldn't jump over a 2-page PDF. Submit button cried and left!" },
  { name: "Attendance", emoji: "📋", color: "#fcc419", roast: "ULTRA NOOB! 74.9% attendance killed you. Even your proxy rejected you!" },
  { name: "Backlog", emoji: "📚", color: "#ff922b", roast: "PRO MAX NOOB! Backlog hugged you tight and asked for next semester fees!" },
  { name: "Practical", emoji: "🧪", color: "#51cf66", roast: "CLASSIC NOOB! Code ran smoothly in hostel, died in front of teacher!" },
  { name: "Workshop", emoji: "🛠️", color: "#4dabf7", roast: "SLEEPY NOOB! You fell asleep on the workshop pillar. Zero certificate!" },
  { name: "Internship", emoji: "💼", color: "#cc5de8", roast: "BROKEN NOOB! Sent 50 resumes, hit 1 Internship pillar, got 'unpaid exposure'!" },
  { name: "Exam", emoji: "📖", color: "#ff8787", roast: "LEGENDARY NOOB! Studied Unit 1 only, Exam pillar slapped you with Unit 5!" }
];

const NOOB_TITLES = [
  "CERTIFIED NOOB 🤡",
  "BACKBENCH LEGEND 💀",
  "SKILL ISSUE MAX 😂",
  "ACADEMIC NOOB 🎓",
  "PROXY REJECTED 🚫"
];

const ANNOUNCEMENTS = [
  "Your friend: 'I didn't study bro' — gets 95/100.",
  "CR: 'Tomorrow is definitely the last date.' (Said every day.)",
  "47 unread messages in Class Group. 46 are memes.",
  "Exam prep starts right after this reel... maybe."
];

const WHATSAPP_CHATS = [
  { sender: "Class Group", msg: "Bro send notes fast, exam in 20 mins!" },
  { sender: "Teammate #3", msg: "I'll do my part tonight (seen 3 days ago)" },
  { sender: "Canteen Bhai", msg: "Last samosa finished. Cry harder." },
  { sender: "Prof. Sharma", msg: "Tomorrow surprise viva. Not a surprise anymore." }
];

const VIVA_QUESTIONS = [
  {
    q: "Teacher asks: 'Why didn't you study?'",
    options: ["Sir Wi-Fi was slow", "I was studying mentally", "Syllabus was scary"],
    funnyReply: "Teacher laughed... then gave 2/10."
  },
  {
    q: "Friend asks: 'Kitna padha?' (How much did you study?)",
    options: ["Just index page", "Nothing bro (lying)", "Only title & date"],
    funnyReply: "Classic topper dialogue detected!"
  },
  {
    q: "Best time to start a 10-page Assignment?",
    options: ["11:55 PM tonight", "Tomorrow morning", "When teacher forgets"],
    funnyReply: "Adrenaline unlocked. PDF still failed to upload!"
  },
  {
    q: "Attendance is 74.9%. What is your superpower?",
    options: ["Fake cough in office", "Begging nicely", "Praying for holiday"],
    funnyReply: "HOD said: 'Nice try beta.'"
  }
];

const state = {
  mode: null,
  score: 0,
  timer: 45,
  loopId: null,
  tickerId: null,
  toastId: null,
  paused: false,
  hitName: "Nothing",
  roast: "You survived! Not a noob today.",
  playerY: 264,
  vy: 0,
  pillars: [],
  spawnTimer: 0,
  shieldTime: 0,
  boostTime: 0,
  vivaIdx: 0,
  vivaMsg: "",
  attendance: 50,
  samosa: { x: 420, y: 180 },
  teammatesAwake: 0,
  battery: 20,
  chapters: 0
};

const els = {
  mode: document.getElementById("hud-mode"),
  score: document.getElementById("hud-score"),
  timer: document.getElementById("hud-timer"),
  ticker: document.getElementById("ticker-text"),
  menu: document.getElementById("menu-screen"),
  game: document.getElementById("game-screen"),
  gameover: document.getElementById("gameover-screen"),
  instructions: document.getElementById("mode-instructions"),
  voiceToggle: document.getElementById("btn-voice-toggle"),
  voiceBar: document.getElementById("voice-status-bar"),
  voiceTranscript: document.getElementById("voice-transcript"),
  canvas: document.getElementById("game-canvas"),
  panel: document.getElementById("interactive-panel"),
  btns: [
    document.getElementById("btn-action-a"),
    document.getElementById("btn-action-b"),
    document.getElementById("btn-action-c"),
    document.getElementById("btn-action-d"),
    document.getElementById("btn-action-e")
  ],
  toasts: document.getElementById("toast-container")
};
const ctx = els.canvas.getContext("2d");

/* ---------- DUAL VOICE ENGINE (SpeechRecognition + Loudness Fallback) ---------- */
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let voiceActive = false;
let audioCtx = null;
let micStream = null;
let analyser = null;
let loudnessRaf = null;
let lastClapJump = 0;
let lastCmdToken = "";
let lastCmdTime = 0;

function setVoiceMsg(msg) {
  if (els.voiceTranscript) els.voiceTranscript.textContent = msg;
}

// Instant, zero-lag voice command dispatcher
function handleVoiceCommand(text, resultKey = "") {
  const cmd = text.toLowerCase().trim();
  if (!cmd) return;
  const words = cmd.split(/\s+/);
  const tail = words.slice(-3).join(" ");
  const now = performance.now();

  function canFire(actionName) {
    const token = `${resultKey}:${actionName}`;
    if (actionName === "jump") {
      // Allow instant jump; only block duplicate same-frame echo
      if (now - lastCmdTime < 80 && token === lastCmdToken) return false;
    } else if (token === lastCmdToken && now - lastCmdTime < 300) {
      return false;
    }
    lastCmdToken = token;
    lastCmdTime = now;
    return true;
  }

  setVoiceMsg(`Heard: "${tail}"`);

  // Global pause / resume (works reliably across all interim results)
  if (/\b(pause|paused|paws|pos|pass|stop|ruk|ruko|wait|hold|freeze)\b/.test(tail) || cmd.includes("pause")) {
    if (canFire("pause")) pauseGame();
    return;
  }
  if (/\b(resume|resumed|unpause|play|start|continue|chalu|wapas)\b/.test(tail) || cmd.includes("resume")) {
    if (canFire("resume")) resumeGame();
    return;
  }

  // Ultra-fast 1-to-1 voice mapping in Campus Run
  if (state.mode === "run") {
    if (/\b(shield|sheld|protect|bachao|block|kavach)\b/.test(tail)) {
      if (canFire("shield")) activateShield();
      return;
    }
    if (/\b(boost|fast|speed|turbo|bhag|dash)\b/.test(tail)) {
      if (canFire("boost")) activateBoost();
      return;
    }
    if (/\b(jump|jum|jamp|jomp|jmp|dump|pump|up|hop|kood|uchal)\b/.test(tail) || cmd.includes("jump")) {
      if (canFire("jump")) jumpRunner();
      return;
    }
  } else if (state.mode === "attendance") {
    if (/\b(present|sir|tap|mark|yes|attendance|hajri)\b/.test(tail) && canFire("att")) {
      els.btns[0].click();
    }
  } else if (state.mode === "group") {
    if (/\b(wake|submit|shout|utho|tap|work)\b/.test(tail) && canFire("grp")) {
      els.btns[0].click();
    }
  } else if (state.mode === "exam") {
    if (/\b(charge|battery|plug)\b/.test(tail) && canFire("charge")) {
      els.btns[0].click();
    } else if (/\b(read|study|chapter|padh)\b/.test(tail) && canFire("study")) {
      els.btns[1].click();
    }
  }
}

async function startMicLoudnessMonitor() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(micStream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    function checkVolume() {
      if (!voiceActive || !analyser) return;
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      const avg = sum / data.length;
      const now = performance.now();
      // Volume monitor kept strictly for mic-alive check; actions ONLY run from exact word commands (so "shield" / "pause" NEVER accidentally triggers "jump")!
      if (avg > 52 && now - lastClapJump > 600) {
        lastClapJump = now;
        console.log("Mic audio active, waiting for exact command word...");
      }
      loudnessRaf = requestAnimationFrame(checkVolume);
    }
    checkVolume();
  } catch (err) {
    setVoiceMsg(`Mic permission blocked: ${err.message}`);
  }
}

function stopMicLoudnessMonitor() {
  cancelAnimationFrame(loudnessRaf);
  if (micStream) {
    micStream.getTracks().forEach(t => t.stop());
    micStream = null;
  }
  if (audioCtx) {
    try { audioCtx.close(); } catch (_) {}
    audioCtx = null;
  }
  analyser = null;
}

async function toggleVoice() {
  if (voiceActive) { stopVoice(); return; }

  voiceActive = true;
  els.voiceToggle.textContent = "🎙️ Mic: ON";
  els.voiceToggle.classList.add("listening");
  setVoiceMsg("Starting mic... allow permission if asked!");

  // 1. Always start loudness monitor (works on localhost/HTTPS in all modern browsers)
  await startMicLoudnessMonitor();

  // 2. Start Web Speech Recognition for exact words
  if (!SpeechRecognition) {
    setVoiceMsg("Mic volume ON (shout to jump). Use Chrome/Edge for word commands!");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 3;

  recognition.onresult = e => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (!res || !res[0]) continue;
      // Fire immediately on primary interim transcript (fastest possible path)
      handleVoiceCommand(res[0].transcript, `${i}`);
    }
  };
  recognition.onerror = e => {
    console.warn("SpeechRecognition error:", e.error);
    if (e.error === "not-allowed") {
      setVoiceMsg("Allow mic in browser address bar!");
    } else if (e.error !== "no-speech" && e.error !== "aborted") {
      setVoiceMsg(`Voice status: ${e.error} (shout-jump still active!)`);
    }
  };
  recognition.onend = () => {
    if (voiceActive && recognition) {
      setTimeout(() => {
        try { recognition.start(); } catch (_) {}
      }, 10);
    }
  };

  try {
    recognition.start();
    setVoiceMsg("Listening (exact words)! Say: jump / shield / boost / pause / resume");
  } catch (err) {
    setVoiceMsg(`Speech start note: ${err.message}`);
  }
}

function stopVoice() {
  voiceActive = false;
  stopMicLoudnessMonitor();
  if (recognition) {
    const r = recognition;
    recognition = null;
    try { r.stop(); } catch (_) {}
  }
  els.voiceToggle.textContent = "🎙️ Mic: OFF";
  els.voiceToggle.classList.remove("listening");
  setVoiceMsg("Mic off. Tap button to turn on!");
}

/* ---------- CAMPUS RUN ACTIONS ---------- */
function jumpRunner() {
  if (state.mode !== "run" || state.paused) return;
  // Trigger jump immediately on ground or near-ground; no missed voice jumps
  if (state.playerY >= 210 || state.vy > -120) {
    state.vy = -540;
    setVoiceMsg("JUMPED! ⬆️");
  }
}

function activateShield() {
  if (state.mode !== "run" || state.paused) return;
  state.shieldTime = 4.0;
  setVoiceMsg("SHIELD ON! 🛡️");
}

function activateBoost() {
  if (state.mode !== "run" || state.paused) return;
  state.boostTime = 3.0;
  state.score += 5;
  setVoiceMsg("BOOST ON! ⚡");
}

function pauseGame() {
  if (!state.mode) return;
  state.paused = true;
  setVoiceMsg("PAUSED ⏸️");
}

function resumeGame() {
  if (!state.mode) return;
  state.paused = false;
  state.lastTime = performance.now();
  setVoiceMsg("RUNNING ▶️");
}

/* ---------- SCREENS & HELPERS ---------- */
function showScreen(name) {
  [els.menu, els.game, els.gameover].forEach(s => s.classList.remove("active"));
  document.getElementById(`${name}-screen`).classList.add("active");
}

function pushToast() {
  const item = WHATSAPP_CHATS[Math.floor(Math.random() * WHATSAPP_CHATS.length)];
  const div = document.createElement("div");
  div.className = "toast";
  div.innerHTML = `<strong>${item.sender}</strong>${item.msg}`;
  els.toasts.appendChild(div);
  setTimeout(() => div.remove(), 3800);
}

function startBackgroundChaos() {
  clearInterval(state.tickerId);
  clearInterval(state.toastId);
  if (els.ticker) {
    els.ticker.textContent = ANNOUNCEMENTS[Math.floor(Math.random() * ANNOUNCEMENTS.length)];
    state.tickerId = setInterval(() => {
      if (els.ticker) {
        els.ticker.textContent = ANNOUNCEMENTS[Math.floor(Math.random() * ANNOUNCEMENTS.length)];
      }
    }, 4500);
  }
  state.toastId = setInterval(pushToast, 8000);
}

function stopLoops() {
  cancelAnimationFrame(state.loopId);
  clearInterval(state.tickerId);
  clearInterval(state.toastId);
}

function resetUI() {
  els.btns.forEach(b => { b.classList.add("hidden"); b.onclick = null; });
  els.panel.classList.add("hidden");
  els.panel.innerHTML = "";
}

function updateHud() {
  els.mode.textContent = (state.mode || "MENU").toUpperCase();
  els.score.textContent = Math.floor(state.score);
  els.timer.textContent = state.mode === "run" ? "∞" : `${Math.max(0, Math.ceil(state.timer))}s`;
}

/* ---------- START ANY GAME ---------- */
function startMode(mode) {
  stopLoops();
  resetUI();

  state.mode = mode;
  state.paused = false;
  state.score = 0;
  state.timer = 30;
  state.hitName = "Time Over";
  state.roast = "Time ended! Not a total noob, just slow. 😂";
  state.playerY = 264;
  state.vy = 0;
  state.pillars = [];
  state.spawnTimer = 0.8;
  state.shieldTime = 0;
  state.boostTime = 0;
  state.vivaIdx = 0;
  state.vivaMsg = "";
  state.attendance = 50;
  state.samosa = { x: 420, y: 180 };
  state.teammatesAwake = 0;
  state.battery = 30;
  state.chapters = 0;

  showScreen("game");
  startBackgroundChaos();

  if (mode === "run") {
    els.instructions.textContent = "Say 'JUMP' (or shout / tap Space) to cross every pillar! Hit 1 pillar = GAME OVER!";
    [
      ["⬆️ JUMP", jumpRunner],
      ["🛡️ SHIELD", activateShield],
      ["⚡ BOOST", activateBoost],
      ["⏸️ PAUSE", pauseGame],
      ["▶️ RESUME", resumeGame]
    ].forEach(([label, fn], i) => {
      els.btns[i].textContent = label;
      els.btns[i].classList.remove("hidden");
      els.btns[i].onclick = fn;
    });
  } else if (mode === "viva") {
    els.instructions.textContent = "Say 'one', 'two', 'three' or tap any funny answer!";
    renderViva();
  } else if (mode === "attendance") {
    els.instructions.textContent = "Say 'present' / 'sir' or tap fast to reach 75% attendance!";
    els.btns[0].textContent = "✋ Say 'Present Sir!' (+3%)";
    els.btns[0].classList.remove("hidden");
    els.btns[0].onclick = () => {
      state.attendance = Math.min(100, state.attendance + 3);
      state.score += 10;
      if (state.attendance >= 75) {
        endGame("75% REACHED!", "PRO JUGAADU! You tricked the attendance sheet and survived!", true);
      }
    };
  } else if (mode === "canteen") {
    els.instructions.textContent = "Say 'samosa' or tap directly on the 🥟 Samosa!";
  } else if (mode === "group") {
    els.instructions.textContent = "Say 'wake' / 'submit' or tap to wake up all 5 sleeping teammates!";
    els.btns[0].textContent = "📢 Shout 'SUBMIT NOW!'";
    els.btns[0].classList.remove("hidden");
    els.btns[0].onclick = () => {
      state.teammatesAwake = Math.min(5, state.teammatesAwake + 1);
      state.score += 20;
      if (state.teammatesAwake >= 5) {
        endGame("TEAM AWAKE!", "MIRACLE! All 5 teammates opened the Google Doc at once!", true);
      }
    };
  } else if (mode === "exam") {
    els.instructions.textContent = "Say 'charge' or 'study' (or use buttons) to finish 5 chapters!";
    els.btns[0].textContent = "🔌 Charge (+25% battery)";
    els.btns[1].textContent = "📖 Read 1 Chapter (-20% battery)";
    els.btns[0].classList.remove("hidden");
    els.btns[1].classList.remove("hidden");
    els.btns[0].onclick = () => { state.battery = Math.min(100, state.battery + 25); };
    els.btns[1].onclick = () => {
      if (state.battery < 20) {
        state.battery = 0;
        endGame("0% BATTERY", "NOOB! Laptop died right before Chapter 1 ended. Good night!", false);
        return;
      }
      state.battery -= 20;
      state.chapters += 1;
      state.score += 25;
      if (state.chapters >= 5) {
        endGame("EXAM READY!", "TOPPER ALERT! You actually finished 5 chapters!", true);
      }
    };
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.paused) update(dt);
    render();
    updateHud();
    if (state.mode !== "run" && state.timer <= 0) {
      endGame("TIME UP", "NOOB TIMING! Bell rang and you're still writing your name!", false);
      return;
    }
    if (state.mode) state.loopId = requestAnimationFrame(loop);
  }
  state.loopId = requestAnimationFrame(loop);
}

function renderViva() {
  const q = VIVA_QUESTIONS[state.vivaIdx % VIVA_QUESTIONS.length];
  els.panel.classList.remove("hidden");
  els.panel.innerHTML = `<strong>${q.q}</strong><div style="color:var(--ok);margin-top:6px;">${state.vivaMsg}</div>`;
  q.options.forEach((opt, i) => {
    els.btns[i].textContent = `${i + 1}. ${opt}`;
    els.btns[i].classList.remove("hidden");
    els.btns[i].onclick = () => {
      state.score += 10;
      state.vivaMsg = q.funnyReply;
      state.vivaIdx++;
      if (state.vivaIdx >= 5) {
        endGame("VIVA DONE!", "Teacher gave up asking questions. You win by pure confidence!", true);
      } else {
        renderViva();
      }
    };
  });
}

function update(dt) {
  if (state.mode !== "run") state.timer -= dt;
  if (state.shieldTime > 0) state.shieldTime = Math.max(0, state.shieldTime - dt);
  if (state.boostTime > 0) state.boostTime = Math.max(0, state.boostTime - dt);

  if (state.mode === "run") {
    state.vy += 1250 * dt;
    state.playerY = Math.min(264, state.playerY + state.vy * dt);

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const p = PILLARS[Math.floor(Math.random() * PILLARS.length)];
      state.pillars.push({ x: 860, w: 66, h: 74, passed: false, p });
      state.spawnTimer = state.boostTime > 0 ? 0.9 : 1.75;
    }

    const speed = state.boostTime > 0 ? 520 : 255;
    for (const obs of state.pillars) {
      obs.x -= speed * dt;
      if (!obs.passed && obs.x + obs.w < 92) {
        obs.passed = true;
        state.score += 10;
      }
      const playerBottom = state.playerY + 34;
      const pillarTop = 300 - obs.h;
      const hitX = obs.x < 120 && obs.x + obs.w > 88;
      const hitY = playerBottom > pillarTop + 6;
      if (hitX && hitY) {
        if (state.shieldTime > 0) {
          obs.x = -200;
          state.score += 15;
        } else {
          endGame(`${obs.p.emoji} ${obs.p.name}`, obs.p.roast, false);
          return;
        }
      }
    }
    state.pillars = state.pillars.filter(o => o.x > -120);
  }
}

function render() {
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
  ctx.fillStyle = "#182035";
  ctx.fillRect(0, 300, els.canvas.width, 60);

  if (state.mode === "run") {
    if (state.shieldTime > 0) {
      ctx.beginPath();
      ctx.arc(108, state.playerY + 18, 34, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(77, 171, 247, 0.2)";
      ctx.fill();
      ctx.strokeStyle = "#4dabf7";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.font = "12px Inter, sans-serif";
      ctx.fillStyle = "#4dabf7";
      ctx.fillText(`SHIELD ${state.shieldTime.toFixed(1)}s`, 74, state.playerY - 22);
    }
    ctx.font = "36px sans-serif";
    ctx.fillText("🏃", 84, state.playerY + 32);
    if (state.shieldTime > 0) {
      ctx.font = "30px sans-serif";
      ctx.fillText("🛡️", 112, state.playerY + 30);
    }

    state.pillars.forEach(obs => {
      const topY = 300 - obs.h;
      ctx.fillStyle = obs.p.color;
      ctx.fillRect(obs.x, topY, obs.w, obs.h);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, topY, obs.w, obs.h);

      ctx.font = "28px sans-serif";
      ctx.fillText(obs.p.emoji, obs.x + 17, topY + 36);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.fillText(obs.p.name, obs.x - 2, topY - 8);
    });

    if (state.paused) {
      ctx.fillStyle = "rgba(9,12,19,0.75)";
      ctx.fillRect(0, 0, els.canvas.width, els.canvas.height);
      ctx.fillStyle = "#ffd166";
      ctx.font = "bold 36px Inter, sans-serif";
      ctx.fillText("⏸️ PAUSED", 315, 175);
    }
  } else if (state.mode === "attendance") {
    ctx.fillStyle = "#f3f5fa";
    ctx.font = "bold 28px Inter, sans-serif";
    ctx.fillText(`Attendance: ${state.attendance}% / 75%`, 250, 150);
    ctx.fillStyle = "#2a334a";
    ctx.fillRect(170, 185, 500, 36);
    ctx.fillStyle = state.attendance >= 75 ? "#38d9a9" : "#ffd166";
    ctx.fillRect(170, 185, (state.attendance / 100) * 500, 36);
  } else if (state.mode === "canteen") {
    ctx.font = "54px sans-serif";
    ctx.fillText("🥟", state.samosa.x - 26, state.samosa.y + 18);
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 16px Inter, sans-serif";
    ctx.fillText("Tap or say 'Samosa'!", 330, 42);
  } else if (state.mode === "group") {
    ctx.font = "44px sans-serif";
    for (let i = 0; i < 5; i++) {
      ctx.fillText(i < state.teammatesAwake ? "🧑‍💻" : "😴", 140 + i * 125, 190);
    }
    ctx.fillStyle = "#f3f5fa";
    ctx.font = "bold 22px Inter, sans-serif";
    ctx.fillText(`Awake Teammates: ${state.teammatesAwake} / 5`, 290, 110);
  } else if (state.mode === "exam") {
    ctx.fillStyle = "#f3f5fa";
    ctx.font = "bold 26px Inter, sans-serif";
    ctx.fillText(`🔋 Battery: ${state.battery}%   |   📖 Chapters: ${state.chapters} / 5`, 180, 175);
  } else if (state.mode === "viva") {
    ctx.fillStyle = "#f3f5fa";
    ctx.font = "bold 28px Inter, sans-serif";
    ctx.fillText(`👨‍🏫 Viva Question ${Math.min(5, state.vivaIdx + 1)} / 5`, 265, 175);
  }
}

function endGame(hitName, roast, isWin) {
  stopLoops();
  state.mode = null;
  showScreen("gameover");

  const badge = document.getElementById("gameover-badge");
  const title = document.getElementById("gameover-title");
  if (isWin) {
    badge.textContent = "LEGEND WIN";
    badge.style.background = "#38d9a9";
    badge.style.color = "#062119";
    title.textContent = "🎉 YOU ACTUALLY WON!";
  } else {
    badge.textContent = "NOOB ALERT";
    badge.style.background = "#ff5c5c";
    badge.style.color = "#fff";
    title.textContent = NOOB_TITLES[Math.floor(Math.random() * NOOB_TITLES.length)];
  }

  document.getElementById("gameover-roast").textContent = `"${roast}"`;
  document.getElementById("final-score").textContent = Math.floor(state.score);
  document.getElementById("final-hit").textContent = hitName;
  document.getElementById("final-rank").textContent = isWin ? "Pro Survivor" : "Ultra Noob";
}

document.querySelectorAll(".mode-card").forEach(card => {
  card.addEventListener("click", () => startMode(card.dataset.mode));
});
els.voiceToggle.addEventListener("click", toggleVoice);
document.getElementById("btn-quit").addEventListener("click", () => { stopLoops(); state.mode = null; showScreen("menu"); });
document.getElementById("btn-retry").addEventListener("click", () => startMode("run"));
document.getElementById("btn-menu").addEventListener("click", () => { stopLoops(); state.mode = null; showScreen("menu"); });

els.canvas.addEventListener("click", e => {
  if (state.mode === "run") {
    jumpRunner();
  } else if (state.mode === "canteen") {
    const rect = els.canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (els.canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (els.canvas.height / rect.height);
    if (Math.hypot(mx - state.samosa.x, my - state.samosa.y) < 55) {
      state.score += 15;
      state.samosa = { x: 90 + Math.random() * 660, y: 80 + Math.random() * 190 };
    }
  }
});

window.addEventListener("keydown", e => {
  if (state.mode === "run") {
    if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); jumpRunner(); }
    if (e.code === "KeyS") activateShield();
    if (e.code === "KeyB") activateBoost();
    if (e.code === "KeyP") state.paused ? resumeGame() : pauseGame();
  }
});

startBackgroundChaos();
