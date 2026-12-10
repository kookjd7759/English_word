const topics = window.wordTopics ?? [];
const nav = document.querySelector('#topics');
let currentTopic;
const sectionButtons = document.querySelector('#section-buttons');
let selectedSection = -1;
const search = document.querySelector('#search');
const study = document.querySelector('#study');
const content = document.querySelector('#content');
const title = document.querySelector('#title');
const count = document.querySelector('#count');
const pronunciationStatus = document.querySelector('#pronunciation-status');

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function pronunciationButton(answers, locales, label, flag) {
  const button = element('button', flag ? '' : 'All');
  button.type = 'button';
  button.className = flag ? 'pronounce' : 'pronounce pronounce-all';
  button.setAttribute('aria-label', label);
  button.title = label;
  if (flag) {
    const icon = element('img', '');
    icon.src = flag;
    icon.alt = '';
    button.append(icon);
  }
  button.addEventListener('click', () => {
    const speech = window.speechSynthesis;
    if (!speech || !window.SpeechSynthesisUtterance) {
      pronunciationStatus.textContent = '이 브라우저에서는 발음을 재생할 수 없어요. Chrome이나 Edge에서 페이지를 열어 보세요.';
      return;
    }

    pronunciationStatus.textContent = '';
    speech.cancel();
    const voices = speech.getVoices();
    for (const locale of locales) {
      const utterance = new SpeechSynthesisUtterance(answers.join('. '));
      utterance.lang = locale;
      const voice = voices.find(voice => voice.lang.toLowerCase() === locale.toLowerCase());
      if (voice) utterance.voice = voice;
      utterance.addEventListener('error', event => {
        if (event.error === 'canceled' || event.error === 'interrupted') return;
        pronunciationStatus.textContent = '영어 발음을 재생할 수 없어요. 기기의 영어 음성 설정을 확인해 주세요.';
      });
      speech.speak(utterance);
    }
  });
  return button;
}


function loadTopic(query) {
  selectedSection = -1;
  const labels = ['전체', ...(currentTopic?.sections.map(section => section.title || '단어') ?? [])];
  const buttons = labels.map((label, position) => {
    const button = element('button', label);
    const index = position - 1;
    button.type = 'button';
    button.setAttribute('aria-pressed', String(index === selectedSection));
    button.addEventListener('click', () => {
      if (index === selectedSection) return;
      sectionButtons.children[selectedSection + 1].setAttribute('aria-pressed', 'false');
      selectedSection = index;
      button.setAttribute('aria-pressed', 'true');
      render();
    });
    return button;
  });
  sectionButtons.replaceChildren(...buttons);
  search.value = query;
  render();
}

const dialog = document.querySelector('#cards');
const practice = document.querySelector('#practice');
const flash = document.querySelector('#flash');
const previous = document.querySelector('#prev');
const next = document.querySelector('#next');
let deck = [];
let cardIndex = 0;
let flipped = false;

function drawCard() {
  const [prompt, ...answers] = deck[cardIndex];
  document.querySelector('#side').textContent = flipped ? '영어' : '문제';
  document.querySelector('#term').textContent = flipped ? answers.join(' | ') : prompt;
  flash.classList.toggle('flipped', flipped);
  document.querySelector('#position').textContent = (cardIndex + 1) + ' / ' + deck.length;
  previous.disabled = cardIndex === 0;
  next.disabled = cardIndex === deck.length - 1;
}

function moveCard(step) {
  cardIndex = Math.max(0, Math.min(deck.length - 1, cardIndex + step));
  flipped = false;
  drawCard();
}

practice.onclick = () => {
  cardIndex = 0;
  flipped = false;
  document.querySelector('#deck-title').textContent = currentTopic.title;
  drawCard();
  dialog.showModal();
  flash.focus();
};
flash.onclick = () => { flipped = !flipped; drawCard(); };
previous.onclick = () => moveCard(-1);
next.onclick = () => moveCard(1);
document.querySelector('#close-deck').onclick = () => dialog.close();
dialog.onkeydown = event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    moveCard(event.key === 'ArrowRight' ? 1 : -1);
  }
};

function render() {
  deck = [];
  const topic = currentTopic;
  const query = search.value.trim().toLocaleLowerCase();
  const hide = study.getAttribute('aria-pressed') === 'true';
  content.replaceChildren();
  title.textContent = topic?.title ?? '등록된 주제가 없어요';
  
  let visibleSections = 0;

  topic?.sections.forEach((section, index) => {
    if (selectedSection !== -1 && selectedSection !== index) return;
    const rows = section.rows.filter(row => matchesQuery(row, query));
    const showNote = section.note && !hide && (!query || rows.length || section.note.toLocaleLowerCase().includes(query));
    if (!rows.length && !showNote) return;
    deck.push(...rows.filter(row => row.length > 1));
    visibleSections += 1;
    const group = element('section', '');
    const heading = element('h3', section.title || '단어');
    heading.id = `section-${index}`;
    group.append(heading);
    if (showNote) group.append(element('p', section.note));
    const table = element('table', '');
    table.setAttribute('aria-labelledby', heading.id);
    const columns = table.createTHead().insertRow();
    for (const label of ['한국어', '영어', '발음 듣기']) {
      const column = element('th', label);
      column.scope = 'col';
      if (label === '발음 듣기') {
        const icon = element('img', '');
        icon.src = './speaker.svg';
        icon.alt = '';
        icon.className = 'speaker-icon';
        column.append(' ', icon);
      }
      columns.append(column);
    }
    columns.hidden = !rows.some(row => row.length > 1);
    const body = table.createTBody();
    for (const [prompt, ...answers] of rows) {
      const row = body.insertRow();
      const left = row.insertCell();
      left.textContent = prompt;
      if (!answers.length) {
        left.colSpan = 3;
        continue;
      }
      const right = row.insertCell();
      const answer = element('span', answers.join(' | '));
      answer.lang = 'en';
      const audio = row.insertCell();
      const voices = element('div', '');
      voices.className = 'pronunciation-buttons';
      voices.append(
        pronunciationButton(answers, ['en-US', 'en-GB'], '미국식 발음 후 영국식 발음 듣기'),
        pronunciationButton(answers, ['en-US'], '미국식 영어 발음 듣기', './flag-us.svg'),
        pronunciationButton(answers, ['en-GB'], '영국식 영어 발음 듣기', './flag-gb.svg')
      );
      audio.append(voices);
      if (hide) {
        const reveal = element('button', '정답 보기');
        reveal.type = 'button';
        reveal.className = 'reveal';
        reveal.setAttribute('aria-expanded', 'false');
        answer.hidden = true;
        reveal.addEventListener('click', () => {
          answer.hidden = !answer.hidden;
          reveal.textContent = answer.hidden ? '정답 보기' : '정답 숨기기';
          reveal.setAttribute('aria-expanded', String(!answer.hidden));
        });
        const controls = element('div');
        controls.className = 'answer-controls';
        controls.append(answer, reveal);
        right.append(controls);
      } else {
        right.append(answer);
      }
    }
    if (rows.length) group.append(table);
    content.append(group);
  });
  practice.disabled = !deck.length;
  count.textContent = topic ? `단어 ${deck.length}개` : '';
  if (topic && !visibleSections) content.append(element('p', '표시할 단어가 없어요.'));
}

const numberFormat = new Intl.NumberFormat('ko-KR');
const homeSearch = document.querySelector('#home-search');
const homeResults = document.querySelector('#home-results');
const resultList = document.querySelector('#result-list');
const resultCount = document.querySelector('#result-count');
const topicCards = document.createDocumentFragment();
const entries = [];

function topicLink(topic, query = '') {
  const hash = '#' + encodeURIComponent(topic.file);
  return query ? hash + '?q=' + encodeURIComponent(query) : hash;
}

function matchesQuery(row, query) {
  return row.some(cell => cell.toLocaleLowerCase().includes(query));
}

for (const topic of topics) {
  const topicEntries = topic.sections.flatMap(section => section.rows
    .filter(row => row.length > 1)
    .map(row => ({ topic, section, row })));
  entries.push(...topicEntries);

  const link = element('a', '');
  link.href = topicLink(topic);
  const label = topic.file.replace(/\.md$/i, '');
  link.append(element('strong', label), element('span', numberFormat.format(topicEntries.length) + '개 단어'));
  const arrow = element('span', '→');
  arrow.className = 'topic-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  link.append(arrow);
  topicCards.append(link);
}
nav.append(topicCards);
document.querySelector('#total-words').textContent = numberFormat.format(entries.length);
document.querySelector('#total-topics').textContent = numberFormat.format(topics.length);
if (!topics.length) nav.append(element('p', '등록된 단어장이 없어요.'));

function searchHome() {
  const text = homeSearch.value.trim();
  const query = text.toLocaleLowerCase();
  homeResults.hidden = !query;
  resultList.replaceChildren();
  if (!query) {
    resultCount.textContent = '';
    return;
  }

  const matches = entries.filter(({ row }) => matchesQuery(row, query));
  resultCount.textContent = matches.length
    ? numberFormat.format(matches.length) + '개 단어'
    : '검색 결과가 없어요. 다른 단어를 입력해 보세요.';
  const results = document.createDocumentFragment();
  for (const { topic, section, row: [meaning, ...answers] } of matches) {
    const item = element('li', '');
    const link = element('a', '');
    link.href = topicLink(topic, text);
    const english = element('strong', answers.join(' | '));
    english.lang = 'en';
    link.append(english, element('span', meaning), element('small', [topic.title, section.title].filter(Boolean).join(' · ')));
    item.append(link);
    results.append(item);
  }
  resultList.append(results);
}

function openFile() {
  if (dialog.open) dialog.close();
  window.speechSynthesis?.cancel();
  const [file, params = ''] = location.hash.slice(1).split('?');
  pronunciationStatus.textContent = '';
  currentTopic = topics.find(topic => encodeURIComponent(topic.file) === file);
  const home = document.querySelector('#home');
  const topic = document.querySelector('#topic');
  home.hidden = Boolean(currentTopic);
  topic.hidden = !currentTopic;
  document.title = currentTopic ? currentTopic.title + ' · 영어 단어장' : '영어 단어장';
  if (currentTopic) loadTopic(new URLSearchParams(params).get('q') ?? '');
}

window.addEventListener('hashchange', () => {
  openFile();
  window.scrollTo(0, 0);
  document.querySelector(currentTopic ? '#title' : '#home-title').focus({ preventScroll: true });
});
homeSearch.addEventListener('input', searchHome);
searchHome();
search.addEventListener('input', render);
study.addEventListener('click', () => {
  const hide = study.getAttribute('aria-pressed') !== 'true';
  study.setAttribute('aria-pressed', String(hide));
  study.textContent = hide ? '영어 다시 표시' : '영어 가리기';
  render();
});
openFile();
