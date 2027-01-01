const rows = [
  { name: "Red", color: "#dc2626", ascending: true },
  { name: "Yellow", color: "#eab308", ascending: true },
  { name: "Green", color: "#16a34a", ascending: false },
  { name: "Blue", color: "#2563eb", ascending: false }
];

const storageKey = "qwixx-score-v1";
const historyStorageKey = "qwixx-game-history-v1";
const lockThreshold = 6;
let state = loadState();
let gameHistory = loadGameHistory();

function loadState() {
  localStorage.removeItem(storageKey);
  return { marks: rows.map(() => []), penalties: [] };
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function loadGameHistory() {
  localStorage.removeItem(historyStorageKey);
  return [];
}

function saveGameHistory() {
  localStorage.setItem(historyStorageKey, JSON.stringify(gameHistory));
}

function renderGameHistory() {
  const resultBoxes = document.querySelectorAll("#game-history-results strong");
  resultBoxes.forEach((box, index) => {
    if (box.id === "game-history-total") return;
    box.textContent = gameHistory[index] === undefined ? "" : gameHistory[index];
  });
  const historyTotal = gameHistory.reduce((sum, result) => sum + Number(result || 0), 0);
  document.getElementById("game-history-total").textContent = historyTotal;
  document.getElementById("games-count").textContent = gameHistory.length;
  document.getElementById("games-total").textContent = historyTotal;
  document.getElementById("restart-button").classList.toggle("limit-reached", gameHistory.length >= 10);
}

function render() {
  const sheet = document.getElementById("score-sheet");
  sheet.innerHTML = "";

  rows.forEach((row, rowIndex) => {
    const line = document.createElement("div");
    line.className = "color-row";
    line.style.setProperty("--row-color", row.color);
    line.setAttribute("aria-label", `${row.name} row`);

    const numbers = row.ascending ? [2,3,4,5,6,7,8,9,10,11,12] : [12,11,10,9,8,7,6,5,4,3,2];
    const marks = state.marks[rowIndex];
    const numericMarks = marks.filter(mark => mark !== "lock" && mark !== "blocked");
    const rowClosed = marks.includes("lock");
    const rowBlocked = marks.includes("blocked");
    const markedIndices = numericMarks.map(mark => numbers.indexOf(mark)).filter(index => index >= 0);
    const rightmostMarkedIndex = markedIndices.length ? Math.max(...markedIndices) : -1;
    const terminalNumber = row.ascending ? 12 : 2;

    numbers.forEach((number, numberIndex) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "number";
      if (state.marks[rowIndex].includes(number)) button.classList.add("marked");
      if (!(rowClosed || rowBlocked) && marks.includes(number) && numberIndex !== rightmostMarkedIndex) {
        button.classList.add("blocked-removal", "unavailable");
        button.disabled = true;
      }
      const terminalLocked = number === terminalNumber && numericMarks.length < 5 && !marks.includes(number);
      if (rowClosed || rowBlocked || terminalLocked || (rightmostMarkedIndex >= 0 && numberIndex < rightmostMarkedIndex && !marks.includes(number))) {
        button.classList.add("unavailable");
        button.disabled = true;
      }
      button.textContent = number;
      button.setAttribute("aria-pressed", String(state.marks[rowIndex].includes(number)));
      button.addEventListener("click", () => toggleMark(rowIndex, number));
      line.appendChild(button);
    });

    const lockButton = document.createElement("button");
    lockButton.type = "button";
    lockButton.className = "number lock";
    if (rowClosed) lockButton.classList.add("marked");
    if (!rowClosed && (rowBlocked || numericMarks.length < lockThreshold)) {
      lockButton.classList.add("unavailable");
      lockButton.disabled = true;
    }
    if (rowBlocked) lockButton.disabled = true;
    lockButton.textContent = "\u{1F512}";
    lockButton.setAttribute("aria-label", `${row.name} row lock`);
    lockButton.setAttribute("aria-pressed", String(rowClosed));
    lockButton.addEventListener("click", () => toggleLock(rowIndex));
    line.appendChild(lockButton);

    const blockButton = document.createElement("button");
    blockButton.type = "button";
    blockButton.className = "number row-block";
    if (rowBlocked || rowClosed) blockButton.classList.add("marked");
    if (rowClosed) blockButton.disabled = true;
    blockButton.textContent = "X";
    blockButton.setAttribute("aria-label", `${row.name} row blocked`);
    blockButton.setAttribute("aria-pressed", String(rowBlocked));
    blockButton.addEventListener("click", () => toggleRowBlock(rowIndex));
    line.appendChild(blockButton);

    const score = document.createElement("div");
    score.className = "row-score";
    score.textContent = rowScore(numericMarks.length + (rowClosed ? 1 : 0));
    line.appendChild(score);
    sheet.appendChild(line);
  });

  const penaltyButtons = document.getElementById("penalty-buttons");
  penaltyButtons.innerHTML = "";
  [1,2,3,4].forEach(index => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `penalty${state.penalties.includes(index) ? " marked" : ""}`;
    const available = index === 1 || state.penalties.includes(index - 1);
    if (!available && !state.penalties.includes(index)) {
      button.classList.add("unavailable");
      button.disabled = true;
    }
    button.textContent = index;
    button.setAttribute("aria-label", `Fehlwurf ${index}`);
    button.setAttribute("aria-pressed", String(state.penalties.includes(index)));
    button.addEventListener("click", () => togglePenalty(index));
    penaltyButtons.appendChild(button);
  });

  updateTotals();
  renderGameHistory();
  applyEndState();
}

function toggleMark(rowIndex, number) {
  const row = rows[rowIndex];
  const numbers = row.ascending ? [2,3,4,5,6,7,8,9,10,11,12] : [12,11,10,9,8,7,6,5,4,3,2];
  const marks = state.marks[rowIndex];
  if (marks.includes("blocked")) return;
  const numericMarks = marks.filter(mark => mark !== "lock" && mark !== "blocked");
  const terminalNumber = row.ascending ? 12 : 2;
  if (!marks.includes(number) && number === terminalNumber && numericMarks.length < 5) return;
  if (marks.includes(number)) {
    const markedIndices = numericMarks.map(mark => numbers.indexOf(mark)).filter(index => index >= 0);
    const rightmostMarkedIndex = markedIndices.length ? Math.max(...markedIndices) : -1;
    if (marks.includes("lock") || numbers.indexOf(number) !== rightmostMarkedIndex) return;
    state.marks[rowIndex] = marks.filter(mark => mark !== number);
  } else {
    const targetIndex = numbers.indexOf(number);
    const markedIndices = marks.map(mark => numbers.indexOf(mark)).filter(index => index >= 0);
    if (markedIndices.some(index => index >= targetIndex)) return;
    state.marks[rowIndex] = [...marks, number];
  }
  saveState();
  render();
}

function toggleLock(rowIndex) {
  const marks = state.marks[rowIndex];
  if (marks.includes("blocked")) return;
  const numericMarks = marks.filter(mark => mark !== "lock" && mark !== "blocked");
  if (marks.includes("lock")) {
    state.marks[rowIndex] = marks.filter(mark => mark !== "lock");
  } else if (numericMarks.length >= lockThreshold) {
    state.marks[rowIndex] = [...marks, "lock"];
    showToast("Farbe geschlossen", rowIndex);
  }
  saveState();
  render();
}

function toggleRowBlock(rowIndex) {
  const marks = state.marks[rowIndex];
  if (marks.includes("lock")) return;
  if (marks.includes("blocked")) {
    state.marks[rowIndex] = marks.filter(mark => mark !== "blocked");
  } else {
    state.marks[rowIndex] = [...marks, "blocked"];
    showToast("Farbe geschlossen", rowIndex);
  }
  saveState();
  render();
}

function togglePenalty(index) {
  if (state.penalties.includes(index)) {
    const highestSelected = state.penalties.length ? Math.max(...state.penalties) : 0;
    if (index !== highestSelected) return;
    state.penalties = state.penalties.filter(value => value !== index);
  } else {
    const previousSelected = index === 1 || state.penalties.includes(index - 1);
    if (!previousSelected) return;
    state.penalties = [...state.penalties, index];
  }
  saveState();
  render();
}

function rowScore(count) {
  return [0,1,3,6,10,15,21,28,36,45,55,66,78][count] || 0;
}

let toastTimer;

function showToast(message, rowIndex) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.style.backgroundColor = rows[rowIndex].color;
  toast.style.color = "#000";

  const rowElement = document.querySelectorAll(".color-row")[rowIndex];
  if (rowElement) {
    const rect = rowElement.getBoundingClientRect();
    toast.style.position = "fixed";
    toast.style.left = "50%";
    toast.style.top = `${rect.top + rect.height / 2}px`;
    toast.style.transform = "translate(-50%, -50%)";
  }

  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 1500);
}

function updateTotals() {
  const colorTotal = state.marks.reduce((sum, marks) => {
    const crossCount = marks.filter(mark => typeof mark === "number").length +
      (marks.includes("lock") ? 1 : 0);
    return sum + rowScore(crossCount);
  }, 0);
  const penaltyTotal = state.penalties.length * 5;
  document.getElementById("color-total").textContent = colorTotal;
  document.getElementById("penalty-total").textContent = `-${penaltyTotal}`;
  document.getElementById("grand-total").textContent = colorTotal - penaltyTotal;
}

function applyEndState() {
  const endActive = document.body.classList.contains("end-active");
  document.querySelectorAll(".number, .penalty").forEach(button => {
    if (endActive) button.disabled = true;
  });
}

document.getElementById("reset-button").addEventListener("click", () => {
  document.getElementById("reset-dialog").showModal();
});

document.getElementById("confirm-reset").addEventListener("click", () => {
  state = { marks: rows.map(() => []), penalties: [] };
  document.body.classList.remove("end-active");
  document.getElementById("end-button").classList.remove("active");
  document.getElementById("end-button").classList.remove("neustart-limit");
  document.getElementById("end-button").disabled = false;
  document.getElementById("end-button").textContent = "Spiel beenden";
  document.getElementById("reset-button").hidden = true;
  saveState();
  render();
});

document.getElementById("footer-restart-button").addEventListener("click", () => {
  document.getElementById("restart-dialog").showModal();
});

function resetCompleteGame() {
  state = { marks: rows.map(() => []), penalties: [] };
  gameHistory = [];
  localStorage.removeItem(storageKey);
  saveGameHistory();
  document.body.classList.remove("end-active");
  document.getElementById("end-button").classList.remove("active");
  document.getElementById("end-button").classList.remove("neustart-limit");
  document.getElementById("end-button").disabled = false;
  document.getElementById("end-button").textContent = "Spiel beenden";
  document.getElementById("reset-button").hidden = true;
  render();
}

document.getElementById("confirm-restart").addEventListener("click", resetCompleteGame);
document.getElementById("confirm-upper-restart").addEventListener("click", resetCompleteGame);

function startNextGame() {
  state = { marks: rows.map(() => []), penalties: [] };
  document.body.classList.remove("end-active");
  document.getElementById("end-button").classList.remove("active");
  document.getElementById("end-button").classList.remove("neustart-limit");
  document.getElementById("end-button").disabled = false;
  document.getElementById("end-button").textContent = "Spiel beenden";
  saveState();
  render();
}

document.getElementById("end-button").addEventListener("click", () => {
  const endButton = document.getElementById("end-button");
  if (document.body.classList.contains("end-active")) {
    if (gameHistory.length >= 10) {
      document.getElementById("upper-restart-dialog").showModal();
    } else {
      startNextGame();
    }
  } else if (!endButton.disabled) {
    document.getElementById("end-dialog").showModal();
  }
});

document.getElementById("confirm-end").addEventListener("click", () => {
  const endButton = document.getElementById("end-button");
  if (gameHistory.length === 10) {
    gameHistory.shift();
  }
  gameHistory.push(Number(document.getElementById("grand-total").textContent));
  saveGameHistory();
  endButton.classList.add("active");
  endButton.disabled = false;
  endButton.textContent = gameHistory.length >= 10 ? "Neustart" : "Nächstes Spiel";
  endButton.classList.toggle("neustart-limit", gameHistory.length >= 10);
  document.body.classList.add("end-active");
  render();
});

document.body.classList.remove("end-active");
document.getElementById("end-button").classList.remove("active");
document.getElementById("end-button").disabled = false;
document.getElementById("end-button").textContent = "Spiel beenden";
document.getElementById("reset-button").hidden = true;

render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
