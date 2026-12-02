(() => {
  "use strict";
  const TOTAL = 50;
  const STORAGE_KEY = "obstetricia-academica-v1";
  const TOPICS = [...new Set(window.QUESTION_BANK.map((q) => q.topic))];
  const $ = (id) => document.getElementById(id);
  const screens = { welcome: $("welcome"), exam: $("exam"), results: $("results") };
  let state = null;

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function save() {
    if (!state) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* El simulador sigue funcionando sin almacenamiento. */ }
  }

  function readSaved() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (data && typeof data.name === "string" && Array.isArray(data.ids) && data.ids.length === TOTAL && data.answers && Number.isInteger(data.current)) return data;
    } catch (_) { /* Datos antiguos o almacenamiento bloqueado. */ }
    return null;
  }

  function showScreen(name) {
    Object.entries(screens).forEach(([key, screen]) => screen.classList.toggle("hidden", key !== name));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function questionAt(index) { return window.QUESTION_BANK.find((question) => question.id === state.ids[index]); }
  function answeredCount() { return Object.keys(state.answers).length; }

  function start(name) {
    const prior = readSaved();
    if (prior && prior.name === name && !prior.completed) {
      state = prior;
    } else {
      state = { name, ids: shuffle(window.QUESTION_BANK).slice(0, TOTAL).map((q) => q.id), answers: {}, current: 0, completed: false };
      save();
    }
    showScreen("exam");
    renderQuestion();
  }

  function renderGrid() {
    const grid = $("question-grid");
    grid.replaceChildren();
    state.ids.forEach((id, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(index + 1);
      button.setAttribute("aria-label", `Ir a la pregunta ${index + 1}${state.answers[id] !== undefined ? ", respondida" : ", sin responder"}`);
      if (index === state.current) { button.classList.add("current"); button.setAttribute("aria-current", "step"); }
      if (state.answers[id] !== undefined) button.classList.add("done");
      button.addEventListener("click", () => { state.current = index; save(); renderQuestion(); });
      grid.append(button);
    });
  }

  function renderQuestion() {
    const index = state.current;
    const question = questionAt(index);
    const chosen = state.answers[question.id];
    const isLocked = chosen !== undefined;
    $("greeting-name").textContent = state.name.split(/\s+/)[0];
    $("progress-text").textContent = `Pregunta ${index + 1} de ${TOTAL}`;
    $("answered-text").textContent = `${answeredCount()} respondidas`;
    $("nav-count").textContent = answeredCount();
    $("progress-fill").style.width = `${answeredCount() / TOTAL * 100}%`;
    $("progress-track").setAttribute("aria-valuenow", String(answeredCount()));
    $("question-number").innerHTML = `PREGUNTA ${String(index + 1).padStart(2, "0")} <span>DE ${TOTAL}</span>`;
    $("topic-tag").textContent = question.topic;
    $("level-tag").textContent = question.level;
    $("question-stem").textContent = question.stem;

    const options = $("answer-options");
    options.classList.toggle("locked", isLocked);
    options.replaceChildren(Object.assign(document.createElement("legend"), { className: "sr-only", textContent: "Selecciona una respuesta" }));
    question.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "answer-option";
      if (chosen === optionIndex) label.classList.add("selected");
      if (isLocked && optionIndex === question.answer) label.classList.add("correct");
      if (isLocked && chosen === optionIndex && chosen !== question.answer) label.classList.add("incorrect");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `answer-${question.id}`;
      input.value = String(optionIndex);
      input.checked = chosen === optionIndex;
      input.disabled = isLocked;
      input.addEventListener("change", () => selectAnswer(optionIndex));
      const letter = document.createElement("span");
      letter.className = "choice-letter";
      letter.textContent = String.fromCharCode(65 + optionIndex);
      const text = document.createElement("span");
      text.textContent = option;
      label.append(input, letter, text);
      options.append(label);
    });

    const feedback = $("feedback");
    feedback.classList.toggle("hidden", !isLocked);
    feedback.className = `feedback ${isLocked ? (chosen === question.answer ? "is-correct" : "is-incorrect") : "hidden"}`;
    if (isLocked) {
      const title = document.createElement("h3");
      title.textContent = chosen === question.answer ? "¡Respuesta correcta!" : `Revisa esta respuesta · la correcta es ${String.fromCharCode(65 + question.answer)}`;
      const explanation = document.createElement("p");
      explanation.textContent = question.explanation;
      feedback.replaceChildren(title, explanation);
      feedback.setAttribute("aria-label", title.textContent);
    } else feedback.replaceChildren();

    $("previous-question").disabled = index === 0;
    $("next-question").classList.toggle("hidden", index === TOTAL - 1);
    $("finish-exam").classList.toggle("hidden", index !== TOTAL - 1);
    $("finish-exam").disabled = answeredCount() < TOTAL;
    $("next-question").disabled = !isLocked;
    renderGrid();
  }

  function selectAnswer(choice) {
    const question = questionAt(state.current);
    if (state.answers[question.id] !== undefined) return;
    state.answers[question.id] = choice;
    save();
    renderQuestion();
    $("feedback").focus();
    $("feedback").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function goTo(index) {
    if (index < 0 || index >= TOTAL) return;
    state.current = index;
    save();
    renderQuestion();
    $("question-stem").focus();
  }

  function finish() {
    if (answeredCount() !== TOTAL) return;
    state.completed = true;
    save();
    const summary = buildSummary();
    $("result-name").textContent = state.name.split(/\s+/)[0];
    $("score-correct").textContent = summary.correct;
    $("score-percent").textContent = `${summary.percent}%`;
    $("correct-stat").textContent = summary.correct;
    $("reinforce-stat").textContent = TOTAL - summary.correct;
    $("correct-line").style.width = `${summary.percent}%`;
    $("reinforce-line").style.width = `${100 - summary.percent}%`;
    $("score-ring").style.background = `conic-gradient(var(--plum) ${summary.percent * 3.6}deg,#e9e1e8 ${summary.percent * 3.6}deg)`;
    $("score-message").textContent = summary.percent >= 85 ? "Tienes una base sólida; mantén el repaso de los casos más complejos." : summary.percent >= 65 ? "Vas construyendo una buena base. Refuerza los bloques con menor puntaje." : "Usa el mapa de temas para organizar un repaso y vuelve a intentarlo.";
    renderTopics(summary.byTopic);
    showScreen("results");
  }

  function buildSummary() {
    let correct = 0;
    const byTopic = Object.fromEntries(TOPICS.map((topic) => [topic, { total: 0, correct: 0 }]));
    state.ids.forEach((id) => {
      const q = window.QUESTION_BANK.find((item) => item.id === id);
      const result = byTopic[q.topic];
      result.total += 1;
      if (state.answers[id] === q.answer) { correct += 1; result.correct += 1; }
    });
    return { correct, percent: Math.round(correct / TOTAL * 100), byTopic };
  }

  function renderTopics(byTopic) {
    const root = $("topic-bars");
    root.replaceChildren();
    TOPICS.forEach((topic) => {
      const result = byTopic[topic];
      const percent = result.total ? Math.round(result.correct / result.total * 100) : 0;
      const row = document.createElement("div");
      row.className = `topic-row ${percent < 60 ? "low" : percent < 80 ? "mid" : ""}`;
      const head = document.createElement("div");
      head.className = "topic-row-head";
      const name = document.createElement("strong");
      name.textContent = topic;
      const score = document.createElement("span");
      score.textContent = `${result.correct}/${result.total} · ${percent}%${percent < 60 ? " · Reforzar" : percent >= 80 ? " · Sólido" : " · Repasar"}`;
      const track = document.createElement("div");
      track.className = "topic-row-track";
      track.setAttribute("role", "img");
      track.setAttribute("aria-label", `${topic}: ${result.correct} correctas de ${result.total}`);
      const fill = document.createElement("i");
      fill.style.width = `${percent}%`;
      track.append(fill);
      head.append(name, score);
      row.append(head, track);
      root.append(row);
    });
  }

  $("start-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("student-name").value.trim();
    if (!name) { $("student-name").focus(); return; }
    start(name);
  });
  $("previous-question").addEventListener("click", () => goTo(state.current - 1));
  $("next-question").addEventListener("click", () => goTo(state.current + 1));
  $("finish-exam").addEventListener("click", finish);
  $("exit-exam").addEventListener("click", () => { save(); showScreen("welcome"); $("student-name").value = state.name; });
  $("new-exam").addEventListener("click", () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* Sin almacenamiento, se inicia una sesión nueva igualmente. */ }
    state = null;
    $("student-name").value = "";
    showScreen("welcome");
    $("student-name").focus();
  });
  $("review-answers").addEventListener("click", () => { state.current = 0; showScreen("exam"); renderQuestion(); });

  const saved = readSaved();
  if (saved && !saved.completed) {
    $("student-name").value = saved.name;
    $("start-form").querySelector("button").innerHTML = "Continuar simulacro <span aria-hidden=\"true\">→</span>";
    const hint = $("start-form").querySelector(".field-hint");
    hint.textContent = `Tienes un simulacro en curso: ${answeredCountFor(saved)}/${TOTAL} respuestas guardadas. Puedes continuar cuando quieras.`;
  }

  function answeredCountFor(data) { return Object.keys(data.answers || {}).length; }
})();
