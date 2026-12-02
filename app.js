(() => {
  "use strict";
  const STORAGE_KEY = "obstetricia-academica-v1";
  const BANKS = { theory: window.QUESTION_BANK, cases: window.CASE_BANK };
  const $ = (id) => document.getElementById(id);
  const screens = { welcome: $("welcome"), modeChoice: $("mode-choice"), exam: $("exam"), results: $("results") };
  let state = null;
  let pendingName = "";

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
      if (!data || typeof data.name !== "string" || !Array.isArray(data.ids) || !data.answers || !Number.isInteger(data.current)) return null;
      if (!data.mode) data.mode = "theory"; // Compatibilidad con intentos guardados por la versión anterior.
      const bank = BANKS[data.mode];
      if (!bank || data.ids.length !== bank.length || data.ids.some((id) => !bank.some((q) => q.id === id))) return null;
      return data;
    } catch (_) { /* Datos antiguos o almacenamiento bloqueado. */ }
    return null;
  }

  function showScreen(name) {
    Object.entries(screens).forEach(([key, screen]) => screen.classList.toggle("hidden", key !== name));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function total() { return state.ids.length; }
  function activeBank() { return BANKS[state.mode]; }
  function questionAt(index) { return activeBank().find((question) => question.id === state.ids[index]); }
  function answerFor(id) { return state.answers[id]; }
  function isAnswered(id) { return state.mode === "theory" ? answerFor(id) !== undefined : Boolean(answerFor(id)?.revealed); }
  function answeredCount() { return state.ids.filter(isAnswered).length; }
  function topics() { return [...new Set(activeBank().map((q) => q.topic))]; }

  function start(name, mode) {
    const prior = readSaved();
    if (prior && prior.name === name && prior.mode === mode && !prior.completed) {
      state = prior;
    } else {
      state = { name, mode, ids: shuffle(BANKS[mode]).map((q) => q.id), answers: {}, current: 0, completed: false };
      save();
    }
    showScreen("exam");
    renderQuestion();
    $("question-stem").focus();
  }

  function renderGrid() {
    const grid = $("question-grid");
    grid.replaceChildren();
    state.ids.forEach((id, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(index + 1);
      button.setAttribute("aria-label", `Ir a la pregunta ${index + 1}${isAnswered(id) ? ", respondida" : ", sin responder"}`);
      if (index === state.current) { button.classList.add("current"); button.setAttribute("aria-current", "step"); }
      if (isAnswered(id)) button.classList.add("done");
      button.addEventListener("click", () => { state.current = index; save(); renderQuestion(); $("question-stem").focus(); });
      grid.append(button);
    });
  }

  function renderQuestion() {
    const index = state.current;
    const count = total();
    const question = questionAt(index);
    const answer = answerFor(question.id);
    const isCase = state.mode === "cases";
    const isAnsweredNow = isAnswered(question.id);
    $("greeting-name").textContent = state.name.split(/\s+/)[0];
    $("exam-mode-label").textContent = isCase ? "CASOS CLÍNICOS · DESARROLLO" : "TEORÍA · OPCIÓN MÚLTIPLE";
    $("progress-text").textContent = `Pregunta ${index + 1} de ${count}`;
    $("answered-text").textContent = `${answeredCount()} ${isCase ? "desarrollados" : "respondidas"}`;
    $("nav-count").textContent = answeredCount();
    $("nav-total").textContent = count;
    $("progress-fill").style.width = `${answeredCount() / count * 100}%`;
    $("progress-track").setAttribute("aria-valuemax", String(count));
    $("progress-track").setAttribute("aria-valuenow", String(answeredCount()));
    $("question-number").innerHTML = `PREGUNTA ${String(index + 1).padStart(2, "0")} <span>DE ${count}</span>`;
    $("topic-tag").textContent = question.topic;
    $("level-tag").textContent = question.level;
    $("question-stem").textContent = question.stem;
    if (isCase) {
      const scoreState = buildSummary();
      $("save-note").textContent = `Autoevaluación: ${scoreState.correct}/${scoreState.totalPoints} criterios`;
    } else $("save-note").textContent = "Avance guardado automáticamente";

    const options = $("answer-options");
    const caseResponse = $("case-response");
    options.classList.toggle("hidden", isCase);
    caseResponse.classList.toggle("hidden", !isCase);
    $("feedback").classList.toggle("hidden", isCase || !isAnsweredNow);
    if (isCase) {
      renderCaseResponse(question, answer);
    } else {
      renderTheoryOptions(question, answer);
    }

    $("previous-question").disabled = index === 0;
    $("next-question").classList.toggle("hidden", index === count - 1);
    $("finish-exam").classList.toggle("hidden", index !== count - 1);
    $("finish-exam").disabled = answeredCount() < count;
    $("next-question").disabled = !isAnsweredNow;
    renderGrid();
  }

  function renderTheoryOptions(question, chosen) {
    const options = $("answer-options");
    const isLocked = chosen !== undefined;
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
    feedback.className = `feedback ${isLocked ? (chosen === question.answer ? "is-correct" : "is-incorrect") : "hidden"}`;
    if (isLocked) {
      const title = document.createElement("h3");
      title.textContent = chosen === question.answer ? "¡Respuesta correcta!" : `Revisa esta respuesta · la correcta es ${String.fromCharCode(65 + question.answer)}`;
      const explanation = document.createElement("p");
      explanation.textContent = question.explanation;
      feedback.replaceChildren(title, explanation);
      feedback.setAttribute("aria-label", title.textContent);
    } else feedback.replaceChildren();
  }

  function renderCaseResponse(question, answer) {
    const savedAnswer = answer || { text: "", revealed: false, checks: [] };
    const textarea = $("case-text");
    textarea.value = savedAnswer.text || "";
    textarea.readOnly = Boolean(savedAnswer.revealed);
    $("reveal-case").classList.toggle("hidden", Boolean(savedAnswer.revealed));
    $("reveal-case").disabled = (savedAnswer.text || "").trim().length < 15;
    $("case-response-hint").textContent = savedAnswer.revealed
      ? "Compara tu respuesta con cada criterio y marca los elementos que incluiste."
      : "Redacta primero tu respuesta (al menos 15 caracteres). La pauta no califica automáticamente el texto.";
    const review = $("case-review");
    review.classList.toggle("hidden", !savedAnswer.revealed);
    if (!savedAnswer.revealed) return;
    $("case-model-answer").textContent = question.model;
    const root = $("case-rubric-items");
    root.replaceChildren();
    question.rubric.forEach((criterion, index) => {
      const label = document.createElement("label");
      label.className = "rubric-item";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = Boolean(savedAnswer.checks?.[index]);
      input.setAttribute("aria-label", criterion);
      input.addEventListener("change", () => {
        const current = answerFor(question.id);
        current.checks[index] = input.checked;
        save();
        updateCaseScore();
      });
      const text = document.createElement("span");
      text.textContent = criterion;
      label.append(input, text);
      root.append(label);
    });
  }

  function selectAnswer(choice) {
    const question = questionAt(state.current);
    if (answerFor(question.id) !== undefined) return;
    state.answers[question.id] = choice;
    save();
    renderQuestion();
    $("feedback").focus();
    $("feedback").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function updateCaseScore() {
    const summary = buildSummary();
    $("save-note").textContent = `Autoevaluación: ${summary.correct}/${summary.totalPoints} criterios`;
  }

  function goTo(index) {
    if (index < 0 || index >= total()) return;
    state.current = index;
    save();
    renderQuestion();
    $("question-stem").focus();
  }

  function finish() {
    if (answeredCount() !== total()) return;
    state.completed = true;
    save();
    const summary = buildSummary();
    $("result-name").textContent = state.name.split(/\s+/)[0];
    $("score-correct").textContent = summary.correct;
    $("score-total").textContent = summary.totalPoints;
    $("score-percent").textContent = `${summary.percent}%`;
    $("correct-stat").textContent = summary.correct;
    $("reinforce-stat").textContent = summary.totalPoints - summary.correct;
    $("correct-line").style.width = `${summary.percent}%`;
    $("reinforce-line").style.width = `${100 - summary.percent}%`;
    $("score-ring").style.background = `conic-gradient(var(--plum) ${summary.percent * 3.6}deg,#e9e1e8 ${summary.percent * 3.6}deg)`;
    $("score-percent-label").textContent = state.mode === "cases" ? "autoevaluación" : "aciertos";
    $("correct-label").textContent = state.mode === "cases" ? "CRITERIOS LOGRADOS" : "PREGUNTAS CORRECTAS";
    $("correct-note").textContent = state.mode === "cases" ? "Elementos de la pauta que identificaste" : "Respuestas correctas";
    $("reinforce-label").textContent = state.mode === "cases" ? "CRITERIOS POR REPASAR" : "PREGUNTAS POR REPASAR";
    $("reinforce-note").textContent = state.mode === "cases" ? "Elementos de la pauta no identificados" : "Preguntas respondidas incorrectamente";
    $("score-message").textContent = state.mode === "cases"
      ? "Resultado de autoevaluación según los criterios que marcaste; la web no corrige automáticamente tu texto."
      : summary.percent >= 85 ? "Tienes una base sólida; mantén el repaso de los temas más complejos." : summary.percent >= 65 ? "Vas construyendo una buena base. Refuerza los bloques con menor puntaje." : "Usa el mapa de temas para organizar un repaso y vuelve a intentarlo.";
    $("result-subtitle").textContent = state.mode === "cases" ? "Compara tus respuestas con la pauta y refuerza los elementos pendientes." : "Cada pregunta es una oportunidad para aprender.";
    renderTopics(summary.byTopic);
    showScreen("results");
  }

  function buildSummary() {
    let correct = 0;
    let totalPoints = 0;
    const byTopic = Object.fromEntries(topics().map((topic) => [topic, { total: 0, correct: 0 }]));
    state.ids.forEach((id) => {
      const q = activeBank().find((item) => item.id === id);
      const result = byTopic[q.topic];
      if (state.mode === "theory") {
        result.total += 1;
        totalPoints += 1;
        if (answerFor(id) === q.answer) { correct += 1; result.correct += 1; }
      } else {
        const answer = answerFor(id);
        result.total += q.rubric.length;
        totalPoints += q.rubric.length;
        (answer?.checks || []).forEach((checked, index) => {
          if (checked && index < q.rubric.length) { correct += 1; result.correct += 1; }
        });
      }
    });
    return { correct, totalPoints, percent: totalPoints ? Math.round(correct / totalPoints * 100) : 0, byTopic };
  }

  function renderTopics(byTopic) {
    const root = $("topic-bars");
    root.replaceChildren();
    topics().forEach((topic) => {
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
      track.setAttribute("aria-label", `${topic}: ${result.correct} de ${result.total} ${state.mode === "cases" ? "criterios" : "preguntas"}`);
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
    pendingName = name;
    $("mode-name").textContent = name.split(/\s+/)[0];
    showScreen("modeChoice");
    $("start-theory").focus();
  });
  $("start-theory").addEventListener("click", () => start(pendingName || $("student-name").value.trim(), "theory"));
  $("start-cases").addEventListener("click", () => start(pendingName || $("student-name").value.trim(), "cases"));
  $("back-to-name").addEventListener("click", () => { showScreen("welcome"); $("student-name").focus(); });
  $("case-text").addEventListener("input", () => {
    const question = questionAt(state.current);
    const current = answerFor(question.id) || { text: "", revealed: false, checks: [] };
    current.text = $("case-text").value;
    state.answers[question.id] = current;
    $("reveal-case").disabled = current.text.trim().length < 15;
    save();
  });
  $("reveal-case").addEventListener("click", () => {
    const question = questionAt(state.current);
    const current = answerFor(question.id);
    if (!current || current.text.trim().length < 15) { $("case-text").focus(); return; }
    current.revealed = true;
    current.checks = current.checks || [];
    save();
    renderQuestion();
    $("case-review").focus();
  });
  $("previous-question").addEventListener("click", () => goTo(state.current - 1));
  $("next-question").addEventListener("click", () => goTo(state.current + 1));
  $("finish-exam").addEventListener("click", finish);
  $("exit-exam").addEventListener("click", () => { save(); showScreen("welcome"); $("student-name").value = state.name; });
  $("new-exam").addEventListener("click", () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* Sin almacenamiento, se inicia una sesión nueva igualmente. */ }
    state = null;
    pendingName = "";
    $("student-name").value = "";
    showScreen("welcome");
    $("student-name").focus();
  });
  $("review-answers").addEventListener("click", () => { state.current = 0; showScreen("exam"); renderQuestion(); });

  const saved = readSaved();
  if (saved && !saved.completed) {
    $("student-name").value = saved.name;
    $("start-form").querySelector("button").innerHTML = "Continuar práctica <span aria-hidden=\"true\">→</span>";
    $("start-form").querySelector(".field-hint").textContent = `Tienes una práctica en curso (${answeredCountFor(saved)}/${saved.ids.length}). Elige la modalidad para continuar.`;
  }

  function answeredCountFor(data) {
    return data.mode === "cases"
      ? data.ids.filter((id) => Boolean(data.answers[id]?.revealed)).length
      : Object.keys(data.answers || {}).length;
  }
})();
