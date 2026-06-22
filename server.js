const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

// ── State ─────────────────────────────────────────────────────────────────────
let state = {
  queue: [],            // [{ token, name, phone, addedAt }]
  currentToken: null,
  currentPatientName: null,
  avgConsultTime: 10,
  nextTokenNumber: 1,
  callHistory: [],      // [{ token, name, status }] — 'done' | 'noshow'
  paused: false,        // doctor on break
  pauseReason: "",
  callNextLock: false,  // concurrency lock
  noShowTokens: [],     // tokens marked no-show
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function computeWaitTime(pos) { return pos * state.avgConsultTime; }

function totalQueueMinutes() { return state.queue.length * state.avgConsultTime; }

function buildPayload() {
  return {
    currentToken: state.currentToken,
    currentPatientName: state.currentPatientName,
    queue: state.queue.map((p, i) => ({
      token: p.token,
      name: p.name,
      phone: p.phone,
      position: i,
      estimatedWaitMinutes: computeWaitTime(i + 1),
    })),
    avgConsultTime: state.avgConsultTime,
    totalWaiting: state.queue.length,
    totalQueueMinutes: totalQueueMinutes(),
    nextTokenNumber: state.nextTokenNumber,
    callHistory: state.callHistory.slice(-15),
    paused: state.paused,
    pauseReason: state.pauseReason,
    noShowTokens: state.noShowTokens,
  };
}

function broadcast() { io.emit("state_update", buildPayload()); }

// ── Socket events ─────────────────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`[+] Connected: ${socket.id}`);
  socket.emit("state_update", buildPayload());

  // ADD PATIENT
  socket.on("add_patient", ({ name, phone }) => {
    if (!name || !name.trim()) return;
    const patient = {
      token: state.nextTokenNumber++,
      name: name.trim(),
      phone: phone ? phone.trim() : "",
      addedAt: Date.now(),
    };
    state.queue.push(patient);
    console.log(`[+] Token ${patient.token} — ${patient.name}`);
    broadcast();
  });

  // CALL NEXT — with concurrency lock
  socket.on("call_next", () => {
    if (state.callNextLock) {
      socket.emit("error_msg", "Already processing — please wait.");
      return;
    }
    if (state.paused) {
      socket.emit("error_msg", "Queue is paused. Resume before calling next.");
      return;
    }
    if (state.queue.length === 0) {
      socket.emit("error_msg", "Queue is empty.");
      return;
    }
    state.callNextLock = true;
    const next = state.queue.shift();
    if (state.currentToken !== null) {
      state.callHistory.push({ token: state.currentToken, name: state.currentPatientName, status: "done" });
    }
    state.currentToken = next.token;
    state.currentPatientName = next.name;
    console.log(`[→] Calling Token ${next.token} — ${next.name}`);
    broadcast();
    setTimeout(() => { state.callNextLock = false; }, 500); // release lock after 500ms
  });

  // NO SHOW — mark current patient as no-show
  socket.on("no_show", () => {
    if (state.currentToken === null) {
      socket.emit("error_msg", "No patient is currently being called.");
      return;
    }
    state.callHistory.push({ token: state.currentToken, name: state.currentPatientName, status: "noshow" });
    state.noShowTokens.push(state.currentToken);
    console.log(`[✗] No-show: Token ${state.currentToken}`);
    // Auto-call next if available
    if (state.queue.length > 0 && !state.paused) {
      const next = state.queue.shift();
      state.currentToken = next.token;
      state.currentPatientName = next.name;
      console.log(`[→] Auto-calling Token ${next.token} — ${next.name}`);
    } else {
      state.currentToken = null;
      state.currentPatientName = null;
    }
    broadcast();
  });

  // PAUSE / RESUME
  socket.on("toggle_pause", ({ reason }) => {
    state.paused = !state.paused;
    state.pauseReason = state.paused ? (reason || "Doctor on break") : "";
    console.log(`[${state.paused ? "⏸" : "▶"}] Queue ${state.paused ? "paused" : "resumed"}`);
    broadcast();
  });

  // SET AVG TIME
  socket.on("set_avg_time", ({ minutes }) => {
    const mins = parseInt(minutes, 10);
    if (isNaN(mins) || mins < 1 || mins > 120) {
      socket.emit("error_msg", "Avg time must be 1–120 minutes.");
      return;
    }
    state.avgConsultTime = mins;
    broadcast();
  });

  // REMOVE PATIENT
  socket.on("remove_patient", ({ token }) => {
    const before = state.queue.length;
    state.queue = state.queue.filter((p) => p.token !== token);
    if (state.queue.length < before) broadcast();
  });

  // RESET
  socket.on("reset_queue", () => {
    state = {
      queue: [], currentToken: null, currentPatientName: null,
      avgConsultTime: state.avgConsultTime, nextTokenNumber: 1,
      callHistory: [], paused: false, pauseReason: "",
      callNextLock: false, noShowTokens: [],
    };
    console.log(`[↺] Queue reset`);
    broadcast();
  });

  socket.on("disconnect", () => console.log(`[-] Disconnected: ${socket.id}`));
});

app.get("/health", (_, res) => res.json({ status: "ok", queue: state.queue.length, paused: state.paused }));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n✅  Queue Cure '26 running on http://localhost:${PORT}`);
  console.log(`   Receptionist: http://localhost:${PORT}/receptionist.html`);
  console.log(`   Patient view:  http://localhost:${PORT}/patient.html\n`);
});
