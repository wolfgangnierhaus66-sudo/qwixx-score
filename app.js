const rows = [
  { name: "Red", color: "#dc2626", ascending: true },
  { name: "Yellow", color: "#eab308", ascending: true },
  { name: "Green", color: "#16a34a", ascending: false },
  { name: "Blue", color: "#2563eb", ascending: false }
];

const storageKey = "qwixx-score-v1";
let state = loadState();

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || { marks: rows.map(() => []), penalties: [] };
  } catch {
    return { marks: rows.map(() => []), penalties: [] };
  }
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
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
    const numericMarks = marks.filter(mark => mark !== "lock");
    const rowClosed = marks.includes("lock");
    const markedIndices = numericMarks.map(mark => numbers.indexOf(mark)).filter(index => index >= 0);
    const rightmostMarkedIndex = markedIndices.length ? Math.max(...markedIndices) : -1;
    const terminalNumber = row.ascending ? 12 : 2;

    numbers.forEach((number, numberIndex) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "number";
      if (state.marks[rowIndex].includes(number)) button.classList.add("marked");
      if (!rowClosed && marks.includes(number) && numberIndex !== rightmostMarkedIndex) {
        button.classList.add("blocked-removal");
        button.disabled = true;
      }
      const terminalLocked = number === terminalNumber && numericMarks.length < 5 && !marks.includes(number);
      if (rowClosed || terminalLocked || (rightmostMarkedIndex >= 0 && numberIndex < rightmostMarkedIndex && !marks.includes(number))) {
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
    if (!rowClosed && numericMarks.length < 5) {
      lockButton.classList.add("unavailable");
      lockButton.disabled = true;
    }
    lockButton.textContent = "\u{1F512}";
    lockButton.setAttribute("aria-label", `${row.name} row lock`);
    lockButton.setAttribute("aria-pressed", String(rowClosed));
    lockButton.addEventListener("click", () => toggleLock(rowIndex));
    line.appendChild(lockButton);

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
}

function toggleMark(rowIndex, number) {
  const row = rows[rowIndex];
  const numbers = row.ascending ? [2,3,4,5,6,7,8,9,10,11,12] : [12,11,10,9,8,7,6,5,4,3,2];
  const marks = state.marks[rowIndex];
  const numericMarks = marks.filter(mark => mark !== "lock");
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
  const numericMarks = marks.filter(mark => mark !== "lock");
  if (marks.includes("lock")) {
    state.marks[rowIndex] = marks.filter(mark => mark !== "lock");
  } else if (numericMarks.length >= 5) {
    state.marks[rowIndex] = [...marks, "lock"];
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

function updateTotals() {
  const colorTotal = state.marks.reduce((sum, marks) => sum + rowScore(marks.length), 0);
  const penaltyTotal = state.penalties.length * 5;
  document.getElementById("color-total").textContent = colorTotal;
  document.getElementById("penalty-total").textContent = `-${penaltyTotal}`;
  document.getElementById("grand-total").textContent = colorTotal - penaltyTotal;
}

document.getElementById("reset-button").addEventListener("click", () => {
  document.getElementById("reset-dialog").showModal();
});

document.getElementById("confirm-reset").addEventListener("click", () => {
  state = { marks: rows.map(() => []), penalties: [] };
  saveState();
  render();
});

render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
