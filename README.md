# 🏥 Queue Cure '26 — Hospital Queue Management System

> A real-time, full-stack hospital queue system that eliminates paper tokens and waiting-room confusion. Built for Queue Cure '26 Hackathon on Unstop.

---

## 🚀 Live Demo

- **Receptionist View:** `/receptionist.html`
- **Patient Waiting Room:** `/patient.html`

Open both in separate windows/tabs and watch them sync instantly — no refresh needed.

---

## ✨ Features

| Feature | Details |
|---|---|
| ⚡ Live queue sync | Socket.io WebSockets — both screens update the moment "Call Next" is clicked |
| ⏱️ Real wait time | Computed from avg consultation time × position — never hardcoded |
| 🖥️ Receptionist screen | Add patient, call next, set avg time, remove patient, reset queue |
| 🪑 Patient waiting room | Big token display, tokens ahead, estimated wait, scrollable queue |
| 📢 Voice announcement | Browser SpeechSynthesis announces each token number |
| 🔢 Edge cases handled | Empty queue guard, duplicate removal, input validation, new-day reset |
| 📱 Responsive | Works on mobile, tablet, and TV display |

---

## 🛠️ Tech Stack

- **Backend:** Node.js + Express + Socket.io
- **Frontend:** Vanilla HTML/CSS/JS (no framework — zero build step)
- **Real-time:** WebSocket (Socket.io)
- **Deploy:** Railway / Render (one-click)

---

## 📦 Installation & Running Locally

```bash
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/queue-cure-26
cd queue-cure-26

# 2. Install dependencies
npm install

# 3. Start the server
npm start

# 4. Open in browser
# Receptionist: http://localhost:3000/receptionist.html
# Patient view:  http://localhost:3000/patient.html
```

---

## 🏗️ Project Structure

```
queue-cure-26/
├── server.js              # Express + Socket.io server (all queue logic)
├── package.json
├── public/
│   ├── index.html         # Landing page with links to both screens
│   ├── receptionist.html  # Screen 1: Receptionist control panel
│   └── patient.html       # Screen 2: Patient waiting room display
└── README.md
```

---

## 🔌 Socket Events (API Reference)

### Client → Server (Emitted by frontend)

| Event | Payload | Description |
|---|---|---|
| `add_patient` | `{ name, phone }` | Add a new patient to the end of the queue |
| `call_next` | _(none)_ | Dequeue the next patient; set as current token |
| `set_avg_time` | `{ minutes }` | Update avg consultation time (1–120 min) |
| `remove_patient` | `{ token }` | Remove a specific token from the queue |
| `reset_queue` | _(none)_ | Clear all queue data (new day reset) |

### Server → Client (Broadcast on every state change)

| Event | Payload | Description |
|---|---|---|
| `state_update` | See below | Full queue state pushed to ALL connected clients |
| `error_msg` | `string` | Validation error for the calling socket only |

**`state_update` payload:**
```json
{
  "currentToken": 3,
  "queue": [
    { "token": 4, "name": "Priya S", "position": 0, "estimatedWaitMinutes": 10 },
    { "token": 5, "name": "Ravi K",  "position": 1, "estimatedWaitMinutes": 20 }
  ],
  "avgConsultTime": 10,
  "totalWaiting": 2,
  "nextTokenNumber": 6,
  "callHistory": [1, 2, 3]
}
```

---

## ⏱️ Wait Time Algorithm

```
estimatedWait(position) = (position + 1) × avgConsultTime

Where:
  position      = 0-indexed place in queue (0 = next to be called)
  avgConsultTime = set by receptionist (default: 10 minutes)
```

This is recalculated and broadcast in real-time on every queue change — never hardcoded.

---

## 🔒 Edge Cases Handled

- **Empty queue guard:** Call Next is disabled when queue is empty
- **Input validation:** Name required; avg time clamped to 1–120 min
- **Concurrent updates:** All state mutations happen in a single server-side object; Socket.io broadcasts after every atomic change
- **Reconnection:** New socket connections receive the full current state immediately
- **New day reset:** One-click queue reset preserves avg consult time setting

---

## 📊 Evaluation Criteria Coverage

| Criterion | Weight | How We Address It |
|---|---|---|
| Live queue updates without refresh | 40% | Socket.io WebSocket: state_update broadcast after every mutation |
| Wait time from real data | 25% | `(position + 1) × avgConsultTime` — dynamic, not hardcoded |
| Receptionist screen fast & mistake-proof | 20% | Enter key support, auto-focus, input guards, toast feedback |
| Concurrency & edge cases in thought process | 15% | Server-side atomic state, empty guard, validation, reconnect handling |

---

## 🚀 Deployment (Railway)

1. Push code to GitHub
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Select your repo → Deploy
4. Your live URL will be provided automatically

*No environment variables needed. PORT is set automatically by Railway.*

---

## 👩‍💻 Built by

Harini D — Chennai Institute of Technology, B.E. CSE  
Queue Cure '26 Hackathon | June 2026
