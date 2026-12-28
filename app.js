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
    numbers.forEach((number, numberIndex) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "number";
      if (numberIndex === 10) button.classList.add("lock");
      if (state.marks[rowIndex].includes(number)) button.classList.add("marked");
      button.textContent = number === 12 || number === 2 ? `${number}${numberIndex === 10 ? " L" : ""}` : number;
      button.setAttribute("aria-pressed", String(state.marks[rowIndex].includes(number)));
      button.addEventListener("click", () => toggleMark(rowIndex, number));
      line.appendChild(button);
    });

    const score = document.createElement("div");
    score.className = "row-score";
    score.textContent = rowScore(state.marks[rowIndex].length);
    line.appendChild(score);
    sheet.appendChild(line);
  });

  const penaltyButtons = document.getElementById("penalty-buttons");
  penaltyButtons.innerHTML = "";
  [1,2,3,4].forEach(index => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `penalty${state.penalties.includes(index) ? " marked" : ""}`;
    button.textContent = "X";
    button.setAttribute("aria-label", `Miss ${index}`);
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
  if (marks.includes(number)) {
    state.marks[rowIndex] = marks.filter(mark => mark !== number);
  } else {
    const targetIndex = numbers.indexOf(number);
    const markedIndices = marks.map(mark => numbers.indexOf(mark)).filter(index => index >= 0);
    if (markedIndices.some(index => index >= targetIndex)) return;
    const lockNumber = row.ascending ? 12 : 2;
    if (number === lockNumber && marks.length < 5) return;
    state.marks[rowIndex] = [...marks, number];
  }
  saveState();
  render();
}

function togglePenalty(index) {
  state.penalties = state.penalties.includes(index)
    ? state.penalties.filter(value => value !== index)
    : [...state.penalties, index];
  saveState();
  render();
}

function rowScore(count) {
  return [0,1,3,6,10,15,21,28,36,45,55,66][count] || 0;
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
