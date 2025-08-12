'use strict';

// Storage keys
const STORAGE_KEY = 'calinasar_words_v1';

// Elements
const views = {
  learn: document.getElementById('learn'),
  quiz: document.getElementById('quiz'),
  manage: document.getElementById('manage'),
};
const navButtons = Array.from(document.querySelectorAll('.nav-btn'));
const yearEl = document.getElementById('year');

// Learn elements
const learnFilterEl = document.getElementById('learn-filter');
const cardEl = document.getElementById('card');
const cardImageEl = document.getElementById('card-image');
const cardEnEl = document.getElementById('card-en');
const cardSoEl = document.getElementById('card-so');
const playAudioBtn = document.getElementById('play-audio');
const prevCardBtn = document.getElementById('prev-card');
const nextCardBtn = document.getElementById('next-card');
const learnEmptyEl = document.getElementById('learn-empty');

// Quiz elements
const quizImageEl = document.getElementById('quiz-image');
const quizEnEl = document.getElementById('quiz-en');
const quizOptionsEl = document.getElementById('quiz-options');
const quizPlayBtn = document.getElementById('quiz-play');
const quizNextBtn = document.getElementById('quiz-next');
const quizFeedbackEl = document.getElementById('quiz-feedback');

// Manage elements
const enInput = document.getElementById('en-input');
const soInput = document.getElementById('so-input');
const imgInput = document.getElementById('img-input');
const audioInput = document.getElementById('audio-input');
const recordBtn = document.getElementById('record-btn');
const recordingStatus = document.getElementById('recording-status');
const wordForm = document.getElementById('word-form');
const resetFormBtn = document.getElementById('reset-form');
const exportBtn = document.getElementById('export-btn');
const importInput = document.getElementById('import-input');
const wordsListEl = document.getElementById('words-list');

// State
let words = [];
let currentLearnIndex = 0;
let currentLearnList = [];
let currentQuizIndex = 0;
let mediaRecorder = null;
let recordedChunks = [];
let tempImageDataUrl = null;
let tempAudioDataUrl = null;

// Utilities
function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function generateId() {
  return 'w_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function loadWords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch (e) {
    console.error('Failed to load words', e);
    return [];
  }
}

function saveWords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
}

function seedIfEmpty() {
  if (words.length > 0) return;
  const seedList = [
    'safety law','details','of','devices','pregnancy','heart','problem','tricks','card','brain','take','poems','Story','Shisheye','vision','test','condition','Differentiation','limited','permitted','passenger','Bookstore','Card','Driver\'s license','otherwise','Poems','reading','test','guest','Choose','fall','winter','spring','summer','theme','Outdoor','roller coaster','ride','Amusement park','beach','child','Plan','camp','Walk','fishing','Vacation','raft','river','bowling','skateboarding','tourist','valley','guard','season','present','immediately','guest','cotton candy','streams','desert','beach','island','forest','canyon','hoy.'
  ];
  const today = todayISO();
  words = seedList.map((en) => ({
    id: generateId(),
    english: en,
    somali: '',
    imageDataUrl: '',
    audioDataUrl: '',
    dateAdded: today
  }));
  saveWords();
}

function dataUrlFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function playAudio(dataUrl) {
  if (!dataUrl) return;
  const audio = new Audio(dataUrl);
  audio.play().catch(() => {});
}

function setView(viewId) {
  Object.entries(views).forEach(([id, el]) => {
    el.classList.toggle('hidden', id !== viewId);
  });
}

function refreshYear() {
  yearEl.textContent = new Date().getFullYear();
}

// Learn view
function buildLearnList() {
  const filter = learnFilterEl.value;
  if (filter === 'today') {
    const today = todayISO();
    currentLearnList = words.filter(w => w.dateAdded === today);
  } else {
    currentLearnList = [...words];
  }
  currentLearnIndex = 0;
}

function renderLearnCard() {
  if (currentLearnList.length === 0) {
    cardEl.classList.add('hidden');
    learnEmptyEl.classList.remove('hidden');
    return;
  }
  learnEmptyEl.classList.add('hidden');
  cardEl.classList.remove('hidden');

  const item = currentLearnList[currentLearnIndex];
  cardImageEl.src = item.imageDataUrl || '';
  cardImageEl.style.display = item.imageDataUrl ? 'block' : 'none';
  cardEnEl.textContent = item.english || '—';
  cardSoEl.textContent = item.somali || '—';

  playAudioBtn.onclick = () => playAudio(item.audioDataUrl);
}

function nextLearn() {
  if (currentLearnList.length === 0) return;
  currentLearnIndex = (currentLearnIndex + 1) % currentLearnList.length;
  renderLearnCard();
}

function prevLearn() {
  if (currentLearnList.length === 0) return;
  currentLearnIndex = (currentLearnIndex - 1 + currentLearnList.length) % currentLearnList.length;
  renderLearnCard();
}

// Quiz view (simple: reveal Somali among 4 options if available)
function getSomaliOptions(correctSomali) {
  const pool = words.map(w => w.somali).filter(Boolean);
  const unique = Array.from(new Set(pool));
  const distractors = unique.filter(s => s !== correctSomali);
  shuffleArray(distractors);
  const options = [correctSomali, ...distractors.slice(0, 3)].filter(Boolean);
  shuffleArray(options);
  return options;
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function buildQuizIndexList() {
  const candidates = words.filter(w => w.english);
  if (candidates.length === 0) return [];
  return candidates.map((_, i) => i);
}

function renderQuizCard() {
  const indices = buildQuizIndexList();
  if (indices.length === 0) {
    quizEnEl.textContent = 'No words yet';
    quizOptionsEl.innerHTML = '';
    quizImageEl.style.display = 'none';
    quizFeedbackEl.textContent = '';
    return;
  }
  if (currentQuizIndex >= indices.length) currentQuizIndex = 0;
  const w = words[indices[currentQuizIndex]];

  quizEnEl.textContent = w.english || '—';
  quizImageEl.src = w.imageDataUrl || '';
  quizImageEl.style.display = w.imageDataUrl ? 'block' : 'none';
  quizFeedbackEl.textContent = '';

  const options = getSomaliOptions(w.somali);
  quizOptionsEl.innerHTML = '';

  if (options.length >= 2) {
    options.forEach(opt => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-option';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        const correct = opt === w.somali && !!w.somali;
        btn.classList.add(correct ? 'correct' : 'incorrect');
        quizFeedbackEl.textContent = correct ? 'Correct!' : 'Try again';
      });
      quizOptionsEl.appendChild(btn);
    });
  } else {
    // Fallback: flashcard reveal if not enough Somali data
    const reveal = document.createElement('button');
    reveal.type = 'button';
    reveal.className = 'quiz-option';
    reveal.textContent = 'Reveal Somali';
    reveal.addEventListener('click', () => {
      quizFeedbackEl.textContent = w.somali ? `Somali: ${w.somali}` : 'No Somali yet';
    });
    quizOptionsEl.appendChild(reveal);
  }

  quizPlayBtn.onclick = () => playAudio(w.audioDataUrl);
}

function nextQuiz() {
  const indices = buildQuizIndexList();
  if (indices.length === 0) return;
  currentQuizIndex = (currentQuizIndex + 1) % indices.length;
  renderQuizCard();
}

// Manage view
async function handleFormSubmit(e) {
  e.preventDefault();

  const english = (enInput.value || '').trim();
  const somali = (soInput.value || '').trim();
  if (!english) return;

  let imageDataUrl = tempImageDataUrl;
  let audioDataUrl = tempAudioDataUrl;

  // If user picked files, read them (files override temp preview)
  if (imgInput.files && imgInput.files[0]) {
    imageDataUrl = await dataUrlFromFile(imgInput.files[0]);
  }
  if (audioInput.files && audioInput.files[0]) {
    audioDataUrl = await dataUrlFromFile(audioInput.files[0]);
  }

  const entry = {
    id: generateId(),
    english,
    somali,
    imageDataUrl: imageDataUrl || '',
    audioDataUrl: audioDataUrl || '',
    dateAdded: todayISO(),
  };

  words.unshift(entry);
  saveWords();
  clearForm();
  renderWordsList();
  buildLearnList();
  renderLearnCard();
}

function clearForm() {
  wordForm.reset();
  tempImageDataUrl = null;
  tempAudioDataUrl = null;
  recordingStatus.textContent = 'Not recording';
}

function renderWordsList() {
  if (words.length === 0) {
    wordsListEl.innerHTML = '<p class="empty">No words yet. Add your first above.</p>';
    return;
  }
  wordsListEl.innerHTML = '';
  words.forEach((w) => {
    const item = document.createElement('div');
    item.className = 'word-item';

    const img = document.createElement('img');
    img.className = 'thumb';
    if (w.imageDataUrl) {
      img.src = w.imageDataUrl;
      img.alt = `${w.english} image`;
    } else {
      img.style.display = 'none';
    }

    const row = document.createElement('div');
    row.className = 'word-row';
    const left = document.createElement('div');
    const en = document.createElement('div');
    en.className = 'word-en';
    en.textContent = w.english;
    const so = document.createElement('div');
    so.className = 'word-so';
    so.textContent = w.somali || '—';
    left.appendChild(en);
    left.appendChild(so);

    const actions = document.createElement('div');
    actions.className = 'word-actions';

    const playBtn = document.createElement('button');
    playBtn.className = 'secondary';
    playBtn.textContent = 'Play';
    playBtn.onclick = () => playAudio(w.audioDataUrl);

    const editBtn = document.createElement('button');
    editBtn.className = 'secondary';
    editBtn.textContent = 'Edit';
    editBtn.onclick = () => openEditDialog(w.id);

    const delBtn = document.createElement('button');
    delBtn.className = 'secondary';
    delBtn.textContent = 'Delete';
    delBtn.onclick = () => deleteWord(w.id);

    actions.appendChild(playBtn);
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    row.appendChild(left);
    row.appendChild(actions);

    item.appendChild(img);
    item.appendChild(row);

    wordsListEl.appendChild(item);
  });
}

function openEditDialog(id) {
  const w = words.find(x => x.id === id);
  if (!w) return;
  const newEnglish = prompt('Edit English', w.english);
  if (newEnglish === null) return;
  const newSomali = prompt('Edit Somali', w.somali);
  if (newSomali === null) return;
  w.english = newEnglish.trim();
  w.somali = newSomali.trim();
  saveWords();
  renderWordsList();
  buildLearnList();
  renderLearnCard();
}

function deleteWord(id) {
  if (!confirm('Delete this word?')) return;
  words = words.filter(w => w.id !== id);
  saveWords();
  renderWordsList();
  buildLearnList();
  renderLearnCard();
}

// Recording
async function toggleRecording() {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
    recordBtn.textContent = 'Record';
    recordingStatus.textContent = 'Processing...';
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(stream);

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunks.push(e.data);
    };

    mediaRecorder.onstop = async () => {
      const blob = new Blob(recordedChunks, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.onloadend = () => {
        tempAudioDataUrl = reader.result;
        recordingStatus.textContent = 'Recorded ✓';
      };
      reader.readAsDataURL(blob);
      stream.getTracks().forEach(t => t.stop());
    };

    mediaRecorder.start();
    recordBtn.textContent = 'Stop';
    recordingStatus.textContent = 'Recording...';
  } catch (err) {
    console.error(err);
    alert('Microphone permission is needed to record audio.');
  }
}

// Export/Import
function exportWords() {
  const blob = new Blob([JSON.stringify(words, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'calinasar-words.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importWords(file) {
  const text = await file.text();
  const data = JSON.parse(text);
  if (!Array.isArray(data)) throw new Error('Invalid import');
  // basic normalization
  words = data.map((w) => ({
    id: w.id || generateId(),
    english: (w.english || '').toString(),
    somali: (w.somali || '').toString(),
    imageDataUrl: (w.imageDataUrl || ''),
    audioDataUrl: (w.audioDataUrl || ''),
    dateAdded: w.dateAdded || todayISO(),
  }));
  saveWords();
  renderWordsList();
  buildLearnList();
  renderLearnCard();
  renderQuizCard();
}

// Event wiring
function wireEvents() {
  navButtons.forEach(btn => {
    btn.addEventListener('click', () => setView(btn.dataset.target));
  });

  learnFilterEl.addEventListener('change', () => {
    buildLearnList();
    renderLearnCard();
  });

  nextCardBtn.addEventListener('click', nextLearn);
  prevCardBtn.addEventListener('click', prevLearn);
  playAudioBtn.addEventListener('click', () => {
    const item = currentLearnList[currentLearnIndex];
    if (item) playAudio(item.audioDataUrl);
  });

  wordForm.addEventListener('submit', handleFormSubmit);
  resetFormBtn.addEventListener('click', clearForm);
  recordBtn.addEventListener('click', toggleRecording);

  imgInput.addEventListener('change', async () => {
    if (imgInput.files && imgInput.files[0]) {
      tempImageDataUrl = await dataUrlFromFile(imgInput.files[0]);
    }
  });
  audioInput.addEventListener('change', async () => {
    if (audioInput.files && audioInput.files[0]) {
      tempAudioDataUrl = await dataUrlFromFile(audioInput.files[0]);
    }
  });

  exportBtn.addEventListener('click', exportWords);
  importInput.addEventListener('change', async () => {
    if (importInput.files && importInput.files[0]) {
      try {
        await importWords(importInput.files[0]);
        importInput.value = '';
        alert('Imported successfully');
      } catch (e) {
        alert('Failed to import');
      }
    }
  });

  quizNextBtn.addEventListener('click', nextQuiz);
  quizPlayBtn.addEventListener('click', () => {
    const indices = buildQuizIndexList();
    if (indices.length === 0) return;
    const w = words[indices[currentQuizIndex]];
    playAudio(w.audioDataUrl);
  });
}

function init() {
  refreshYear();
  words = loadWords();
  seedIfEmpty();
  renderWordsList();

  buildLearnList();
  renderLearnCard();
  renderQuizCard();
  wireEvents();
}

window.addEventListener('DOMContentLoaded', init);