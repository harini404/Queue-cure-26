# 🧠 Thought Process Sheet — Queue Cure '26

**Project:** Hospital Queue Management System  
**Builder:** Harini D | Chennai Institute of Technology, B.E. CSE  
**Hackathon:** Queue Cure '26 on Unstop (hosted by Wooble)

---

## 1. Problem Understanding

76% of India's clinics run on paper tokens. Patients have zero visibility into when they'll be called. Doctors have no dashboard. Receptionists rely on memory.

The core issue is **information asymmetry** — the receptionist knows queue state, but the patient doesn't, and there's no real-time bridge.

**Goal:** Build two screens connected in real-time so the moment a receptionist calls the next patient, every patient display updates instantly.

---

## 2. Architecture Decision

**Why Socket.io (not polling)?**

HTTP polling (checking every N seconds) adds latency and server load. WebSockets maintain a persistent connection — when the receptionist clicks "Call Next," the server pushes `state_update` to every connected client in under 50ms.

```
Receptionist → emit(call_next) → Server mutates state → io.emit(state_update) → ALL screens
```

This satisfies the 40% criterion: live updates without any refresh.

**Why single server-side state object?**

All queue mutations happen on one `state` object in `server.js`. This is the single source of truth. Every socket event mutates state **then broadcasts** — there's no possibility of clients getting out of sync with each other.

---

## 3. Wait Time Algorithm

```
estimatedWait(patient at index i) = (i + 1) × avgConsultTime
```

- `i` is 0-indexed (patient at position 0 = next to be called)
- `avgConsultTime` is set by the receptionist and defaults to 10 minutes
- `+1` because the patient currently being seen hasn't finished yet
- Recalculated and re-broadcast on **every queue change** — never stored as a static value

This is live, data-driven wait time — satisfying the 25% criterion.

---

## 4. Concurrency & Edge Cases

### Empty Queue Guard
```js
if (state.queue.length === 0) {
  socket.emit("error_msg", "Queue is empty.");
  return;
}
```
The "Call Next" button is also disabled client-side, but the server-side guard handles concurrent clients.

### New Connection Catch-Up
When any client connects (or reconnects after a network drop), the server immediately emits the **full current state** to that socket alone:
```js
socket.on("connection", (socket) => {
  socket.emit("state_update", { ...currentState });
});
```
This means a patient display refreshing on a tablet will immediately show the correct queue without waiting for the next event.

### Atomic State Mutations
Node.js runs on a single thread. Since all mutations to `state` happen synchronously before the broadcast, there's no risk of a race condition between two clients calling `call_next` simultaneously — the second call will see the updated queue correctly.

### Input Validation
- Name: required, trimmed, empty-string guard
- Avg time: parsed as integer, clamped 1–120 min, NaN guard
- Token removal: filtered by token number, silent no-op if not found

### Reset for New Day
Queue is fully cleared, token numbering restarts at 1, but `avgConsultTime` is preserved (the setting doesn't change between days).

---

## 5. UI Decisions

**Receptionist screen:**
- Enter key submits patient form (speed — receptionist is busy)
- Auto-focus returns to name field after every add
- "Call Next" is the most prominent button (primary action)
- Disable state on empty queue prevents accidental errors
- Toast feedback for every action

**Patient screen:**
- Token number is the dominant element (massive type — readable from 3 metres)
- Flash animation + voice announcement on token change (multi-sensory cue)
- Scrollable queue strip lets patients see their position
- Dark background — designed for TV/monitor in a bright clinic

---

## 6. What I Would Add with More Time

- **Persistent storage:** SQLite or Firebase to survive server restarts
- **Multi-doctor support:** separate queues per doctor
- **SMS notifications:** Twilio to text patients when they're next
- **Analytics dashboard:** avg wait time per day, peak hours
- **Token printing:** small thermal-printer integration

---

## 7. Deployment

Deployed on Railway (zero-config Node.js host). Environment variable `PORT` is automatically set; the server reads `process.env.PORT || 3000`.

No database, no auth — intentionally minimal for a hackathon prototype that proves the real-time core works.
