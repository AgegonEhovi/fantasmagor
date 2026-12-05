(function () {
  'use strict';
  const data = window.QuizData;
  const core = window.QuizCore;
  const screen = document.getElementById('screen');
  const titlebar = document.getElementById('window-title');
  const statusbar = document.getElementById('statusbar');
  const timers = new Set();
  let state = core.initialState();
  let previousCharacters = [];
  let currentStatus = data.start.status;
  let temporaryStatusTimer = null;

  function later(callback, delay) {
    const timer = window.setTimeout(function () {
      timers.delete(timer);
      callback();
    }, delay);
    timers.add(timer);
    return timer;
  }

  function clearTimers() {
    timers.forEach(timer => window.clearTimeout(timer));
    timers.clear();
    temporaryStatusTimer = null;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function setStatus(text) {
    currentStatus = text;
    if (temporaryStatusTimer !== null) {
      window.clearTimeout(temporaryStatusTimer);
      timers.delete(temporaryStatusTimer);
      temporaryStatusTimer = null;
    }
    statusbar.textContent = text;
    statusbar.classList.toggle('invoice', state.screen === 'result');
  }

  function temporaryStatus(text) {
    if (temporaryStatusTimer !== null) {
      window.clearTimeout(temporaryStatusTimer);
      timers.delete(temporaryStatusTimer);
    }
    statusbar.textContent = text;
    temporaryStatusTimer = later(function () {
      temporaryStatusTimer = null;
      statusbar.textContent = currentStatus;
    }, 2400);
  }

  function picture(source, name, initials, className) {
    const frame = element('div', 'image-frame inset ' + className);
    const image = document.createElement('img');
    image.alt = name;
    image.width = 400;
    image.height = 400;
    image.decoding = 'async';
    const fallback = element('div', 'fallback');
    fallback.setAttribute('aria-hidden', 'true');
    fallback.append(element('span', 'fallback-initials', initials), element('span', 'fallback-name', name));
    image.onerror = function () {
      frame.classList.add('is-missing');
      frame.setAttribute('role', 'img');
      frame.setAttribute('aria-label', name);
    };
    image.src = source;
    frame.append(image, fallback);
    return frame;
  }

  function button(text, className, action) {
    const node = element('button', className, text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function render(nodes, heading, shouldScroll = true) {
    screen.replaceChildren(...nodes);
    screen.style.animation = 'none';
    window.requestAnimationFrame(function () {
      screen.style.animation = '';
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      if (shouldScroll) window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  function showStart(shouldScroll) {
    state.screen = 'start';
    titlebar.textContent = 'ocenka_fantasmagor.exe';
    screen.dataset.screen = 'start';
    delete screen.dataset.step;
    setStatus(data.start.status);
    const heading = element('h1', '', data.start.title);
    const start = button(data.start.cta, 'primary start-button', function () {
      if (state.screen !== 'start') return;
      state.question = 0;
      state.screen = 'question';
      showQuestion();
    });
    render([
      picture('./img/start_fantasmagor.jpg', 'Дядюшка Фантасмагор', 'ДФ', 'intro-art'),
      heading,
      element('p', 'intro-text', data.start.text),
      start,
      element('p', 'subtitle', data.start.subtitle)
    ], heading, shouldScroll);
  }

  function advance() {
    state.question += 1;
    if (state.question === data.questions.length) showProcessing();
    else showQuestion();
  }

  function choose(question, answer, selected, answers) {
    if (state.locked || state.screen !== 'question' || data.questions[state.question] !== question) return;
    state.locked = true;
    selected.classList.add('is-selected');
    selected.setAttribute('aria-pressed', 'true');
    answers.classList.add('is-locked');
    answers.querySelectorAll('button').forEach(item => { item.disabled = true; });

    if (question.kind === 'character') {
      if (question.step === 5) state.pick1 = answer.id;
      else state.pick2 = answer.id;
    } else state.score[answer.type] += 1;

    if (question.feedback) {
      if (question.step === 5) {
        const notice = element('p', 'notice', question.feedback);
        notice.setAttribute('role', 'status');
        notice.tabIndex = -1;
        screen.append(notice);
        notice.focus({ preventScroll: true });
        notice.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      } else setStatus(question.feedback);
    }
    later(advance, question.delay || 160);
  }

  function showQuestion() {
    state.screen = 'question';
    state.locked = false;
    const question = data.questions[state.question];
    titlebar.textContent = `Шаг ${question.step} из 9 — ${question.title}`;
    screen.dataset.screen = 'question';
    screen.dataset.step = question.step;
    if (question.status) setStatus(question.status);

    const heading = element('h2', '', question.text);
    const questionBox = element('div', 'question-box inset');
    questionBox.append(heading);
    const answers = element('div', question.kind === 'character' ? 'answers character-list' : 'answers');
    answers.setAttribute('role', 'group');
    answers.setAttribute('aria-label', 'Варианты ответа');
    if (question.kind === 'character') {
      const characters = question.step === 8
        ? core.shuffleCharacters(data.characters, previousCharacters)
        : data.characters.slice();
      if (question.step === 5) previousCharacters = characters.map(char => char.id);
      characters.forEach(function (character) {
        const option = button('', 'answer character-option', function () { choose(question, character, option, answers); });
        option.dataset.characterId = character.id;
        option.setAttribute('aria-label', character.name);
        option.setAttribute('aria-pressed', 'false');
        const photo = picture(character.image, character.fullName, character.initials, 'character-photo');
        photo.setAttribute('aria-hidden', 'true');
        option.append(photo, element('span', 'character-name', character.name));
        answers.append(option);
      });
    } else {
      question.answers.forEach(function (answer, index) {
        const option = button(answer.text, 'answer', function () { choose(question, answer, option, answers); });
        option.dataset.answerIndex = index;
        option.setAttribute('aria-pressed', 'false');
        answers.append(option);
      });
    }
    render([questionBox, answers], heading);
  }

  function showProcessing() {
    state.screen = 'processing';
    state.locked = true;
    titlebar.textContent = 'Обработка акта...';
    screen.dataset.screen = 'processing';
    delete screen.dataset.step;
    const log = element('div', 'processing-log inset');
    log.setAttribute('aria-live', 'polite');
    const progress = element('div', 'progress inset');
    progress.setAttribute('role', 'progressbar');
    progress.setAttribute('aria-label', 'Обработка акта');
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    progress.setAttribute('aria-valuenow', '0');
    for (let i = 0; i < 24; i++) progress.append(element('span', 'progress-segment'));
    render([log, progress], null);
    data.processing.forEach(function (line, index) {
      later(function () { log.append(element('p', 'processing-line', line)); }, (index + 1) * 550);
    });
    for (let i = 1; i <= 24; i++) {
      later(function () {
        progress.children[i - 1].classList.add('is-filled');
        progress.setAttribute('aria-valuenow', String(Math.round(i / 24 * 100)));
      }, i * 95);
    }
    later(showResult, 2400);
  }

  function showResult() {
    state.screen = 'result';
    state.result = core.outcomeId(state.score);
    if (!state.invoice) state.invoice = core.invoiceNumber(state.pick1, state.pick2);
    const outcome = data.outcomes.find(item => item.id === state.result);
    const character = data.characters.find(item => item.id === state.pick2);
    titlebar.textContent = 'Акт обмена — Завершено';
    screen.dataset.screen = 'result';
    delete screen.dataset.step;
    setStatus(state.invoice);

    const heading = element('h2', 'result-title', outcome.title);
    const resultBox = element('div', 'result-box inset');
    resultBox.append(heading, element('p', 'result-description', outcome.text));
    const actions = element('div', 'result-actions');
    const appeal = button('ОСПОРИТЬ ОЦЕНКУ', 'primary', function () {
      if (state.appealed || state.screen !== 'result') return;
      state.appealed = true;
      const text = data.appeals[Math.floor(Math.random() * data.appeals.length)];
      const notice = element('p', 'notice appeal-notice', text);
      notice.setAttribute('role', 'status');
      resultBox.after(notice);
      appeal.textContent = 'Апелляция рассмотрена';
      appeal.disabled = true;
    });
    appeal.id = 'appeal-button';
    const restart = button('Пройти заново', 'restart', function () {
      clearTimers();
      previousCharacters = [];
      state = core.initialState();
      showStart(true);
    });
    restart.id = 'restart-button';
    actions.append(appeal, restart);
    render([
      picture(character.image, character.fullName, character.initials, 'result-portrait'),
      element('p', 'result-caption', 'Выдан в довесок к сделке: ' + character.fullName),
      resultBox, actions
    ], heading);
  }

  document.getElementById('close-button').addEventListener('click', function () { temporaryStatus(data.closeMessage); });
  document.getElementById('help-button').addEventListener('click', function () { temporaryStatus(data.start.status); });
  showStart(false);
})();
