const canvas = document.getElementById('drawCanvas');
const ctx = canvas.getContext('2d');

const lobbyPanel = document.getElementById('lobbyPanel');
const gamePanel = document.getElementById('gamePanel');
const createPanel = document.getElementById('createPanel');
const joinPanel = document.getElementById('joinPanel');
const showCreateBtn = document.getElementById('showCreateBtn');
const showJoinBtn = document.getElementById('showJoinBtn');
const lobbyNameInput = document.getElementById('lobbyNameInput');
const playerNameInput = document.getElementById('playerNameInput');
const joinCodeInput = document.getElementById('joinCodeInput');
const createLobbyBtn = document.getElementById('createLobbyBtn');
const joinLobbyBtn = document.getElementById('joinLobbyBtn');
const publicRoomsList = document.getElementById('publicRoomsList');

const roleText = document.getElementById('roleText');
const boardWordDisplay = document.getElementById('boardWordDisplay');
const timerValue = document.getElementById('timerValue');
const scoreValue = document.getElementById('scoreValue');
const roomLabel = document.getElementById('roomLabel');
const playersText = document.getElementById('playersText');
const colorPicker = document.getElementById('colorPicker');
const brushSize = document.getElementById('brushSize');
const clearBtn = document.getElementById('clearBtn');
const undoBtn = document.getElementById('undoBtn');
const redoBtn = document.getElementById('redoBtn');
const newRoundBtn = document.getElementById('newRoundBtn');
const backLobbyBtn = document.getElementById('backLobbyBtn');
const chatInput = document.getElementById('chatInput');
const chatSendBtn = document.getElementById('chatSendBtn');
const chatMessages = document.getElementById('chatMessages');
const profileToggleBtn = document.getElementById('profileToggleBtn');
const profileOverlay = document.getElementById('profileOverlay');
const closeProfileBtn = document.getElementById('closeProfileBtn');
const profileStatusText = document.getElementById('profileStatusText');
const profileNameInput = document.getElementById('profileNameInput');
const profileHandleInput = document.getElementById('profileHandleInput');
const createProfileBtn = document.getElementById('createProfileBtn');
const useGuestBtn = document.getElementById('useGuestBtn');
const googleClientIdInput = document.getElementById('googleClientIdInput');
const saveGoogleClientIdBtn = document.getElementById('saveGoogleClientIdBtn');
const googleSignInBtn = document.getElementById('googleSignInBtn');
const friendCodeInput = document.getElementById('friendCodeInput');
const addFriendBtn = document.getElementById('addFriendBtn');
const myFriendCode = document.getElementById('myFriendCode');
const friendsList = document.getElementById('friendsList');
const hostSettingsToggleBtn = document.getElementById('hostSettingsToggleBtn');
const settingsOverlay = document.getElementById('settingsOverlay');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const roundTimeInput = document.getElementById('roundTimeInput');
const resetRoundsInput = document.getElementById('resetRoundsInput');
const wordInput = document.getElementById('wordInput');
const addWordBtn = document.getElementById('addWordBtn');
const wordList = document.getElementById('wordList');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const resetWordsBtn = document.getElementById('resetWordsBtn');
const scoreboardCard = document.getElementById('scoreboardCard');
const statusText = document.getElementById('statusText');
const toolButtons = document.querySelectorAll('.tool-btn');

const words = [
  'dragon',
  'rocket',
  'banana',
  'castle',
  'guitar',
  'sunset',
  'pirate',
  'pizza',
  'spaceship',
  'treehouse',
  'snowman',
  'volcano',
  'robot',
  'rainbow',
];

const STORAGE_KEY = 'sketchrush-lobbies';
const PLAYER_ID_KEY = 'sketchrush-player-id';
const PLAYER_NAME_KEY = 'sketchrush-player-name';
const PROFILE_KEY = 'sketchrush-profile';
const FRIENDS_KEY = 'sketchrush-friends';
const GOOGLE_CLIENT_ID_KEY = 'sketchrush-google-client-id';
const DEFAULT_ROUND_DURATION = 60;
const DEFAULT_RESET_ROUNDS = 5;
let rooms = [];
let currentRoom = null;
let currentPlayerId = sessionStorage.getItem(PLAYER_ID_KEY);
let drawing = false;
let currentTool = 'pencil';
let startPoint = null;
let lastPoint = null;
let snapshot = null;
let history = [];
let historyIndex = -1;
let timerId = null;
let transitionTimerId = null;
let hostSettingsOpen = false;
let profileOverlayOpen = false;
let audioContext = null;
let profile = null;
let friends = [];

if (!currentPlayerId) {
  currentPlayerId = `player-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  sessionStorage.setItem(PLAYER_ID_KEY, currentPlayerId);
}

function ensureAudioContext() {
  if (!audioContext) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioContext = new AudioCtx();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
  return audioContext;
}

function playSound(kind = 'click') {
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    const now = ctx.currentTime;
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    if (kind === 'message') {
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(720, now);
      oscillator.frequency.exponentialRampToValueAtTime(900, now + 0.04);
      oscillator.frequency.setValueAtTime(900, now + 0.04);
      oscillator.frequency.exponentialRampToValueAtTime(620, now + 0.13);
    } else if (kind === 'round') {
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(660, now);
      oscillator.frequency.exponentialRampToValueAtTime(440, now + 0.2);
    } else if (kind === 'win') {
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(523, now);
      oscillator.frequency.setValueAtTime(659, now + 0.08);
      oscillator.frequency.setValueAtTime(784, now + 0.16);
    } else if (kind === 'ui') {
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(720, now);
      oscillator.frequency.exponentialRampToValueAtTime(540, now + 0.08);
    } else {
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(900, now);
      oscillator.frequency.exponentialRampToValueAtTime(600, now + 0.08);
    }

    oscillator.start(now);
    oscillator.stop(now + 0.25);
  } catch {
    // ignore audio errors
  }
}

function ensureRoomDefaults(room) {
  if (!room) return room;
  if (!room.settings) {
    room.settings = {
      roundDuration: DEFAULT_ROUND_DURATION,
      resetAfterRounds: DEFAULT_RESET_ROUNDS,
    };
  }
  if (!room.stats) {
    room.stats = { roundsPlayed: 0 };
  }
  if (!room.round) {
    room.round = { active: false };
  }
  if (!Array.isArray(room.wordList)) {
    room.wordList = [...words];
  }
  room.settings.roundDuration = Number(room.settings.roundDuration || DEFAULT_ROUND_DURATION);
  room.settings.resetAfterRounds = Number(room.settings.resetAfterRounds || DEFAULT_RESET_ROUNDS);
  room.stats.roundsPlayed = Number(room.stats.roundsPlayed || 0);
  return room;
}

function loadRooms() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.map(ensureRoomDefaults) : [];
  } catch {
    return [];
  }
}

function saveRooms() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
}

function syncRoomsState() {
  rooms = loadRooms();
  if (currentRoom) {
    const room = rooms.find((item) => item.code === currentRoom.code);
    currentRoom = room ? ensureRoomDefaults(room) : null;
  }
}

function initCanvas() {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = colorPicker.value;
}

function getStoredPlayerName() {
  return sessionStorage.getItem(PLAYER_NAME_KEY) || 'Player';
}

function getPlayerName() {
  const name = playerNameInput.value.trim() || getStoredPlayerName();
  sessionStorage.setItem(PLAYER_NAME_KEY, name);
  playerNameInput.value = name;
  return name;
}

function getCurrentRoom() {
  syncRoomsState();
  return currentRoom;
}

function getCurrentPlayer(room) {
  return room?.players?.find((player) => player.id === currentPlayerId) || null;
}

function loadProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  } catch {
    return null;
  }
}

function saveProfileData(nextProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
  profile = nextProfile;
}

function getStoredGoogleClientId() {
  return localStorage.getItem(GOOGLE_CLIENT_ID_KEY) || '';
}

function saveStoredGoogleClientId(clientId) {
  localStorage.setItem(GOOGLE_CLIENT_ID_KEY, clientId);
  googleClientIdInput.value = clientId;
}

function loadFriends() {
  try {
    const parsed = JSON.parse(localStorage.getItem(FRIENDS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFriendsData(nextFriends) {
  localStorage.setItem(FRIENDS_KEY, JSON.stringify(nextFriends));
  friends = nextFriends;
}

function ensureProfile() {
  if (!profile) {
    profile = loadProfile();
  }
  if (!profile) {
    profile = {
      id: `profile-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: getStoredPlayerName() || 'Guest',
      handle: `guest${Math.random().toString(36).slice(2, 6)}`,
      friendCode: `FR-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      isGuest: true,
    };
    saveProfileData(profile);
  }
  return profile;
}

function syncProfileToPlayer(room) {
  const current = getCurrentPlayer(room);
  if (!current || !profile) return;
  current.profileId = profile.id;
  current.friendCode = profile.friendCode;
  current.profileName = profile.name;
  current.name = profile.name || current.name;
  current.isGuest = Boolean(profile.isGuest);
  current.handle = profile.handle;
}

function getPlayerById(room, id) {
  return room?.players?.find((player) => player.id === id) || null;
}

function isHost(room = getCurrentRoom()) {
  return Boolean(room && currentPlayerId && room.hostId === currentPlayerId);
}

function ensurePlayerInRoom(room) {
  let player = room.players.find((entry) => entry.id === currentPlayerId);
  if (!player) {
    player = { id: currentPlayerId, name: getPlayerName(), score: 0, active: true, lastSeen: Date.now() };
    room.players.push(player);
  } else {
    player.name = getPlayerName();
    player.active = true;
    player.lastSeen = Date.now();
  }
  ensureProfile();
  syncProfileToPlayer(room);
  return player;
}

function getNextDrawer(room) {
  if (!room.players.length) return null;
  const currentDrawerId = room.round?.drawerId;
  const playerIds = room.players.map((player) => player.id);
  if (!currentDrawerId) return playerIds[0];
  const currentIndex = playerIds.indexOf(currentDrawerId);
  return playerIds[(currentIndex + 1) % playerIds.length];
}

function cleanupEmptyRooms() {
  const now = Date.now();
  rooms = rooms.filter((room) => {
    if (!room.players || !room.players.length) return false;
    room.players = room.players.filter((player) => player && player.active !== false && now - player.lastSeen < 45000);
    return room.players.length > 0;
  });
  saveRooms();
}

function heartbeat() {
  syncRoomsState();
  if (currentRoom) {
    const room = rooms.find((item) => item.code === currentRoom.code);
    if (room) {
      ensurePlayerInRoom(room);
      room.updatedAt = Date.now();
      saveRooms();
      renderRoomList();
      renderGameUi();
    }
  }
  cleanupEmptyRooms();
  renderRoomList();
}

function saveSnapshot() {
  snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function restoreSnapshot() {
  if (snapshot) {
    ctx.putImageData(snapshot, 0, 0);
  }
}

function pushHistory() {
  const data = canvas.toDataURL();
  if (historyIndex < history.length - 1) {
    history = history.slice(0, historyIndex + 1);
  }
  history.push(data);
  historyIndex = history.length - 1;
  updateToolButtons();
}

function undo() {
  if (historyIndex <= 0) return;
  historyIndex -= 1;
  restoreFromHistory(history[historyIndex]);
  updateToolButtons();
}

function redo() {
  if (historyIndex >= history.length - 1) return;
  historyIndex += 1;
  restoreFromHistory(history[historyIndex]);
  updateToolButtons();
}

function restoreFromHistory(data) {
  const img = new Image();
  img.onload = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    syncCanvasToRoom();
  };
  img.src = data;
}

function clearCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = colorPicker.value;
  syncCanvasToRoom();
}

function syncCanvasToRoom() {
  const room = getCurrentRoom();
  if (!room?.round) return;
  room.round.canvasData = canvas.toDataURL();
  room.updatedAt = Date.now();
  saveRooms();
}

function setTool(tool) {
  currentTool = tool;
  toolButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.tool === tool);
  });
}

function hexToRgb(hex) {
  const normalized = hex.replace('#', '');
  const fullHex = normalized.length === 3 ? normalized.split('').map((char) => char + char).join('') : normalized;
  const parsed = parseInt(fullHex, 16);
  return {
    r: (parsed >> 16) & 255,
    g: (parsed >> 8) & 255,
    b: parsed & 255,
    a: 255,
  };
}

function colorMatches(first, second, tolerance = 0) {
  return (
    Math.abs(first.r - second.r) <= tolerance &&
    Math.abs(first.g - second.g) <= tolerance &&
    Math.abs(first.b - second.b) <= tolerance &&
    Math.abs(first.a - second.a) <= tolerance
  );
}

function getPixel(imageData, x, y) {
  const index = (y * imageData.width + x) * 4;
  return {
    r: imageData.data[index],
    g: imageData.data[index + 1],
    b: imageData.data[index + 2],
    a: imageData.data[index + 3],
  };
}

function setPixel(imageData, x, y, color) {
  const index = (y * imageData.width + x) * 4;
  imageData.data[index] = color.r;
  imageData.data[index + 1] = color.g;
  imageData.data[index + 2] = color.b;
  imageData.data[index + 3] = color.a;
}

function floodFillAt(x, y) {
  const width = canvas.width;
  const height = canvas.height;
  const imageData = ctx.getImageData(0, 0, width, height);
  const targetColor = getPixel(imageData, Math.floor(x), Math.floor(y));
  const fillColor = hexToRgb(colorPicker.value);

  if (colorMatches(targetColor, fillColor)) return;

  const stack = [[Math.floor(x), Math.floor(y)]];
  const visited = new Uint8Array(width * height);

  while (stack.length) {
    const [cx, cy] = stack.pop();
    if (cx < 0 || cx >= width || cy < 0 || cy >= height) continue;

    const index = cy * width + cx;
    if (visited[index]) continue;
    visited[index] = 1;

    const currentColor = getPixel(imageData, cx, cy);
    if (!colorMatches(currentColor, targetColor, 0)) continue;

    setPixel(imageData, cx, cy, fillColor);
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }

  ctx.putImageData(imageData, 0, 0);
  pushHistory();
  syncCanvasToRoom();
}

function updateToolButtons() {
  const room = getCurrentRoom();
  const isDrawer = Boolean(room?.round?.active && room.round.drawerId === currentPlayerId);
  const canDraw = Boolean(isDrawer);
  const controls = document.getElementById('drawingControls');
  if (controls) {
    controls.classList.toggle('compact-hidden', !canDraw);
  }
  toolButtons.forEach((button) => {
    button.disabled = !canDraw;
  });
  colorPicker.disabled = !canDraw;
  brushSize.disabled = !canDraw;
  undoBtn.disabled = !canDraw || historyIndex <= 0;
  redoBtn.disabled = !canDraw || historyIndex >= history.length - 1;
  clearBtn.disabled = !canDraw;
  newRoundBtn.disabled = !canDraw;
}

function buildMaskedWord(word = '', revealedIndices = []) {
  if (!word) return '';
  return word
    .split('')
    .map((char, index) => {
      if (char === ' ') return ' ';
      return revealedIndices.includes(index) ? char : '_';
    })
    .join(' ');
}

function renderBoardWordDisplay(room = getCurrentRoom()) {
  if (!boardWordDisplay) return;
  if (!room?.round?.active) {
    boardWordDisplay.textContent = '';
    boardWordDisplay.classList.add('hidden');
    return;
  }

  boardWordDisplay.classList.remove('hidden');
  const isDrawer = room.round.drawerId === currentPlayerId;
  const word = room.round.word || '';
  if (isDrawer) {
    boardWordDisplay.textContent = word;
  } else {
    const revealedIndices = Array.isArray(room.round.revealedIndices) ? room.round.revealedIndices : [];
    boardWordDisplay.textContent = buildMaskedWord(word, revealedIndices);
  }
}

function revealWordLetters(room) {
  if (!room?.round?.active || room.round.drawerId === currentPlayerId) return;
  const word = room.round.word || '';
  if (!word) return;
  const revealedIndices = Array.isArray(room.round.revealedIndices) ? room.round.revealedIndices : [];
  const remainingIndices = word
    .split('')
    .map((char, index) => (char !== ' ' && !revealedIndices.includes(index) ? index : null))
    .filter((index) => index !== null);
  if (!remainingIndices.length) return;
  const nextIndex = remainingIndices[Math.floor(Math.random() * remainingIndices.length)];
  room.round.revealedIndices = [...revealedIndices, nextIndex].sort((a, b) => a - b);
  room.updatedAt = Date.now();
  saveRooms();
  renderBoardWordDisplay(room);
}

function updateRoundUi() {
  const room = getCurrentRoom();
  if (!room?.round?.active) {
    timerValue.textContent = `${room?.settings?.roundDuration || DEFAULT_ROUND_DURATION}s`;
    renderBoardWordDisplay(room);
    return;
  }

  const roundDuration = Number(room.settings?.roundDuration || DEFAULT_ROUND_DURATION);
  const elapsed = Math.floor((Date.now() - room.round.startedAt) / 1000);
  const remaining = Math.max(roundDuration - elapsed, 0);
  timerValue.textContent = `${remaining}s`;
  if (!room.round.nextRevealAt) {
    room.round.nextRevealAt = Math.max(8, Math.floor(roundDuration / 4));
  }
  if (room.round.drawerId !== currentPlayerId && elapsed >= room.round.nextRevealAt) {
    revealWordLetters(room);
    room.round.nextRevealAt = Math.min(roundDuration, room.round.nextRevealAt + Math.max(8, Math.floor(roundDuration / 4)));
    saveRooms();
  }
  renderBoardWordDisplay(room);
  if (remaining <= 0) {
    clearInterval(timerId);
    timerId = null;
    finishRound('timeout');
  }
}

function getPointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const clientX = event.touches ? event.touches[0].clientX : event.clientX;
  const clientY = event.touches ? event.touches[0].clientY : event.clientY;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

function startDrawing(event) {
  const room = getCurrentRoom();
  if (!room?.round?.active || room.round.drawerId !== currentPlayerId) return;
  event.preventDefault();

  const pos = getPointerPosition(event);
  if (currentTool === 'bucket') {
    floodFillAt(pos.x, pos.y);
    return;
  }

  drawing = true;
  startPoint = pos;
  lastPoint = pos;
  ctx.lineWidth = brushSize.value;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = currentTool === 'eraser' ? '#ffffff' : colorPicker.value;

  if (currentTool === 'pencil' || currentTool === 'eraser') {
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  } else {
    saveSnapshot();
  }
}

function draw(event) {
  if (!drawing || !startPoint) return;
  event.preventDefault();
  const pos = getPointerPosition(event);
  lastPoint = pos;

  if (currentTool === 'pencil' || currentTool === 'eraser') {
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    syncCanvasToRoom();
    return;
  }

  restoreSnapshot();
  drawShape(startPoint, pos);
}

function drawShape(start, end) {
  const width = end.x - start.x;
  const height = end.y - start.y;

  ctx.strokeStyle = colorPicker.value;

  switch (currentTool) {
    case 'line': {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      break;
    }
    case 'rectangle': {
      const x = Math.min(start.x, end.x);
      const y = Math.min(start.y, end.y);
      const w = Math.abs(width);
      const h = Math.abs(height);
      ctx.strokeRect(x, y, w, h);
      break;
    }
    case 'circle': {
      const radius = Math.hypot(width, height);
      ctx.beginPath();
      ctx.arc(start.x, start.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    default:
      break;
  }
}

function stopDrawing(event) {
  if (!drawing) return;
  drawing = false;
  if (currentTool !== 'pencil' && currentTool !== 'eraser') {
    restoreSnapshot();
    drawShape(startPoint, lastPoint || startPoint);
  }
  startPoint = null;
  lastPoint = null;
  pushHistory();
  syncCanvasToRoom();
}

function getRoomWordPool(room = getCurrentRoom()) {
  if (!room) return [...words];
  const customWords = (room.wordList || [])
    .map((word) => String(word).trim())
    .filter(Boolean);
  return customWords.length ? customWords : [...words];
}

function renderWordEditor() {
  const room = getCurrentRoom();
  if (!room) return;
  const pool = getRoomWordPool(room);
  wordList.innerHTML = pool
    .map((word) => `
      <span class="word-chip">
        <span>${escapeHtml(word)}</span>
        <button type="button" class="secondary" data-word="${escapeHtml(word)}" aria-label="Remove ${escapeHtml(word)}">×</button>
      </span>
    `)
    .join('');

  wordList.querySelectorAll('button[data-word]').forEach((button) => {
    button.addEventListener('click', () => {
      const selectedWord = button.getAttribute('data-word');
      const nextList = (room.wordList || []).filter((word) => String(word).trim() !== selectedWord);
      room.wordList = nextList;
      room.updatedAt = Date.now();
      saveRooms();
      renderWordEditor();
      statusText.textContent = 'Word removed.';
    });
  });
}

function toggleHostSettings(forceOpen) {
  const room = getCurrentRoom();
  if (!room || !isHost(room)) return;
  hostSettingsOpen = typeof forceOpen === 'boolean' ? forceOpen : !hostSettingsOpen;
  settingsOverlay.classList.toggle('hidden', !hostSettingsOpen);
  settingsOverlay.setAttribute('aria-hidden', String(!hostSettingsOpen));
  if (hostSettingsOpen) {
    renderWordEditor();
  }
}

function decodeJwtPayload(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((char) => `%${`00${char.charCodeAt(0).toString(16)}`.slice(-2)}`)
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

function initializeGoogleAuth() {
  const clientId = getStoredGoogleClientId();
  if (!clientId || !window.google?.accounts) {
    return false;
  }
  window.google.accounts.id.initialize({
    client_id: clientId,
    callback: handleGoogleCredentialResponse,
    auto_select: false,
    cancel_on_tap_outside: true,
    ux_mode: 'popup',
  });
  return true;
}

function handleGoogleCredentialResponse(response) {
  const payload = decodeJwtPayload(response.credential);
  if (!payload) {
    profileStatusText.textContent = 'Google sign-in failed.';
    return;
  }
  const nextProfile = {
    id: payload.sub || `profile-${Date.now()}`,
    name: payload.name || payload.given_name || 'Google user',
    handle: payload.email || payload.preferred_username || `google${payload.sub?.slice(0, 6) || ''}`,
    friendCode: `FR-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    isGuest: false,
    email: payload.email || '',
    picture: payload.picture || '',
    provider: 'google',
  };
  saveProfileData(nextProfile);
  profileNameInput.value = nextProfile.name;
  profileHandleInput.value = nextProfile.handle;
  if (currentRoom) {
    ensurePlayerInRoom(currentRoom);
    saveRooms();
  }
  renderProfileOverlay();
  profileStatusText.textContent = `Signed in with Google as ${nextProfile.name}.`;
  playSound('click');
}

function signInWithGoogle() {
  const clientId = getStoredGoogleClientId();
  if (!clientId) {
    profileStatusText.textContent = 'Enter a Google client ID first.';
    return;
  }
  if (!window.google?.accounts) {
    profileStatusText.textContent = 'Google sign-in is not available yet.';
    return;
  }
  if (!initializeGoogleAuth()) {
    profileStatusText.textContent = 'Google sign-in could not be initialized.';
    return;
  }
  window.google.accounts.id.prompt((notification) => {
    if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
      profileStatusText.textContent = 'Google sign-in popup was not shown.';
    }
  });
}

function autoStartGoogleSignIn() {
  const clientId = getStoredGoogleClientId();
  if (!clientId) return;
  if (!window.google?.accounts) return;
  if (!initializeGoogleAuth()) return;
  window.google.accounts.id.prompt((notification) => {
    if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
      profileStatusText.textContent = 'Google sign-in popup was not shown.';
    }
  });
}

function renderProfileOverlay() {
  const activeProfile = ensureProfile();
  friends = loadFriends();
  profileNameInput.value = activeProfile.name || '';
  profileHandleInput.value = activeProfile.handle || '';
  googleClientIdInput.value = getStoredGoogleClientId();
  myFriendCode.textContent = activeProfile.friendCode || '--';
  profileStatusText.textContent = activeProfile.isGuest
    ? 'Playing as a guest. Create a profile to add friends.'
    : `Signed in as ${activeProfile.name || 'player'}.`;
  friendsList.innerHTML = friends.length
    ? friends
        .map((friend) => `
          <span class="word-chip">
            <span>${escapeHtml(friend.name || 'Friend')}</span>
            <small>${escapeHtml(friend.code || '')}</small>
          </span>
        `)
        .join('')
    : '<span class="profile-hint">No friends yet.</span>';
}

function toggleProfileOverlay(forceOpen) {
  profileOverlayOpen = typeof forceOpen === 'boolean' ? forceOpen : !profileOverlayOpen;
  profileOverlay.classList.toggle('hidden', !profileOverlayOpen);
  profileOverlay.setAttribute('aria-hidden', String(!profileOverlayOpen));
  if (profileOverlayOpen) {
    renderProfileOverlay();
    if (getStoredGoogleClientId()) {
      autoStartGoogleSignIn();
    }
  }
}

function createProfile() {
  const name = profileNameInput.value.trim() || getStoredPlayerName() || 'Guest';
  const handle = profileHandleInput.value.trim() || `guest${Math.random().toString(36).slice(2, 6)}`;
  const nextProfile = {
    id: `profile-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    handle,
    friendCode: `FR-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    isGuest: false,
  };
  saveProfileData(nextProfile);
  playerNameInput.value = name;
  sessionStorage.setItem(PLAYER_NAME_KEY, name);
  if (currentRoom) {
    ensurePlayerInRoom(currentRoom);
    saveRooms();
  }
  renderProfileOverlay();
  profileStatusText.textContent = `Profile ready for ${name}.`;
  playSound('click');
}

function useGuestProfile() {
  const nextProfile = {
    id: `profile-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: getStoredPlayerName() || 'Guest',
    handle: `guest${Math.random().toString(36).slice(2, 6)}`,
    friendCode: `FR-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    isGuest: true,
  };
  saveProfileData(nextProfile);
  if (currentRoom) {
    ensurePlayerInRoom(currentRoom);
    saveRooms();
  }
  renderProfileOverlay();
  profileStatusText.textContent = 'Playing as a guest.';
  playSound('click');
}

function saveGoogleClientId() {
  const clientId = googleClientIdInput.value.trim();
  if (!clientId) {
    profileStatusText.textContent = 'Enter a Google client ID to enable sign-in.';
    return;
  }
  saveStoredGoogleClientId(clientId);
  initializeGoogleAuth();
  autoStartGoogleSignIn();
  profileStatusText.textContent = 'Google client ID saved. Sign-in ready.';
  playSound('ui');
}

function addFriend() {
  const activeProfile = ensureProfile();
  const code = friendCodeInput.value.trim().toUpperCase();
  if (!code) return;
  if (code === activeProfile.friendCode.toUpperCase()) {
    profileStatusText.textContent = 'You cannot add yourself.';
    return;
  }
  if (!friends.some((friend) => friend.code === code)) {
    friends.push({ id: `friend-${Date.now()}`, name: 'Friend', code, addedAt: Date.now() });
    saveFriendsData(friends);
  }
  friendCodeInput.value = '';
  renderProfileOverlay();
  profileStatusText.textContent = 'Friend added.';
  playSound('click');
}

function renderHostSettings() {
  const room = getCurrentRoom();
  if (!room) return;
  const show = isHost(room);
  hostSettingsToggleBtn.classList.toggle('hidden', !show);
  if (!show) {
    hostSettingsOpen = false;
    settingsOverlay.classList.add('hidden');
    settingsOverlay.setAttribute('aria-hidden', 'true');
    return;
  }
  roundTimeInput.value = room.settings?.roundDuration || DEFAULT_ROUND_DURATION;
  resetRoundsInput.value = room.settings?.resetAfterRounds || DEFAULT_RESET_ROUNDS;
  settingsOverlay.classList.toggle('hidden', !hostSettingsOpen);
  settingsOverlay.setAttribute('aria-hidden', String(!hostSettingsOpen));
  if (hostSettingsOpen) {
    renderWordEditor();
  }
}

function saveHostSettings() {
  const room = getCurrentRoom();
  if (!room || !isHost(room)) return;
  room.settings.roundDuration = Math.max(10, Math.min(180, Number(roundTimeInput.value || DEFAULT_ROUND_DURATION)));
  room.settings.resetAfterRounds = Math.max(1, Math.min(20, Number(resetRoundsInput.value || DEFAULT_RESET_ROUNDS)));
  room.updatedAt = Date.now();
  saveRooms();
  renderHostSettings();
  renderGameUi();
  statusText.textContent = 'Settings saved.';
}

function addWordToList() {
  const room = getCurrentRoom();
  if (!room || !isHost(room)) return;
  const newWord = wordInput.value.trim().toLowerCase();
  if (!newWord) return;
  const nextList = Array.from(new Set([...(room.wordList || []), newWord]));
  room.wordList = nextList;
  room.updatedAt = Date.now();
  saveRooms();
  renderWordEditor();
  wordInput.value = '';
  statusText.textContent = 'Word added.';
}

function resetWordList() {
  const room = getCurrentRoom();
  if (!room || !isHost(room)) return;
  room.wordList = [...words];
  room.updatedAt = Date.now();
  saveRooms();
  renderWordEditor();
  statusText.textContent = 'Default word list restored.';
}

function getScoreSummary(room) {
  const rankedPlayers = (room.players || []).slice().sort((a, b) => b.score - a.score);
  if (!rankedPlayers.length) return null;
  const topScore = rankedPlayers[0].score;
  const winners = rankedPlayers.filter((player) => player.score === topScore).map((player) => player.name || 'Player');
  return { topScore, winners };
}

function renderScoreboard(room) {
  if (!scoreboardCard) return;
  if (!room) {
    scoreboardCard.classList.add('hidden');
    scoreboardCard.innerHTML = '';
    return;
  }

  const rows = (room.players || [])
    .slice()
    .sort((a, b) => b.score - a.score)
    .map((player) => `
      <div class="scoreboard-row">
        <span>${escapeHtml(player.name || 'Player')}</span>
        <strong>${player.score}</strong>
      </div>
    `)
    .join('');

  const summary = room.round?.scoreSummary;
  scoreboardCard.classList.remove('hidden');
  scoreboardCard.innerHTML = `
    <h4>Scores</h4>
    <div class="scoreboard-list">${rows}</div>
    ${summary ? `<div class="scoreboard-summary">${escapeHtml(summary)}</div>` : ''}
  `;
}

function showScoreboardAndAdvance(summaryText = '') {
  const room = getCurrentRoom();
  if (!room) return;

  room.round.showScores = true;
  room.round.revealed = true;
  room.round.showScoresUntil = Date.now() + 3000;
  room.round.scoreSummary = summaryText;
  if (summaryText) {
    playSound('win');
  }
  room.updatedAt = Date.now();
  saveRooms();
  renderGameUi();

  if (transitionTimerId) clearTimeout(transitionTimerId);
  transitionTimerId = setTimeout(() => {
    transitionTimerId = null;
    const liveRoom = getCurrentRoom();
    if (liveRoom?.round?.showScores) {
      liveRoom.round.showScores = false;
      liveRoom.round.revealed = false;
      saveRooms();
    }
    startRound(true);
  }, 3000);
}

function finishRound(reason) {
  const room = getCurrentRoom();
  if (!room?.round?.active) return;

  room.round.active = false;
  room.round.revealed = true;
  room.round.result = reason;
  room.updatedAt = Date.now();
  room.stats.roundsPlayed = Number(room.stats?.roundsPlayed || 0) + 1;
  let resetSummary = '';
  const leaderboard = getScoreSummary(room);
  if (leaderboard?.winners?.length) {
    const winnerLabel = leaderboard.winners.length > 1 ? leaderboard.winners.join(', ') : leaderboard.winners[0];
    resetSummary = `${winnerLabel} leads with ${leaderboard.topScore} points.`;
  }
  if (room.stats.roundsPlayed >= room.settings.resetAfterRounds) {
    room.players.forEach((player) => {
      player.score = 0;
    });
    room.stats.roundsPlayed = 0;
    if (leaderboard?.winners?.length) {
      resetSummary = `${leaderboard.winners.join(', ')} won this set with ${leaderboard.topScore} points. Scores reset.`;
      appendChatMessage(room, {
        id: `reset-${Date.now()}`,
        playerId: 'system',
        playerName: 'System',
        text: `${leaderboard.winners.join(', ')} won this set with ${leaderboard.topScore} points. Scores reset.`,
        kind: 'system',
      });
    }
  }
  saveRooms();
  renderGameUi();

  const word = room.round.word;
  if (reason === 'correct') {
    statusText.textContent = `Correct! The word was ${word}.`;
  } else {
    statusText.textContent = `Time is up! The word was ${word}.`;
  }

  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }

  playSound('round');
  appendChatMessage(room, {
    id: `round-${Date.now()}`,
    playerId: 'system',
    playerName: 'System',
    text: `The word was ${word}.`,
    kind: 'system',
  });
  showScoreboardAndAdvance(resetSummary);
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function appendChatMessage(room, message) {
  if (!room.chat) room.chat = [];
  room.chat.push(message);
  room.chat = room.chat.slice(-40);
  if (message.kind !== 'system') {
    playSound('message');
  }
  room.updatedAt = Date.now();
  saveRooms();
  renderChatMessages();
}

function renderChatMessages() {
  const room = getCurrentRoom();
  if (!chatMessages) return;
  if (!room?.chat?.length) {
    chatMessages.innerHTML = '<div class="chat-bubble system"><div class="chat-bubble-meta">System</div><div class="chat-bubble-text">Start chatting or guessing here.</div></div>';
    return;
  }

  chatMessages.innerHTML = room.chat
    .map((message) => {
      const isSelf = message.playerId === currentPlayerId;
      const kind = message.kind === 'system' ? 'system' : isSelf ? 'self' : 'other';
      const sender = message.playerName || 'Player';
      return `
        <div class="chat-bubble ${kind}">
          <div class="chat-bubble-meta">${escapeHtml(sender)}</div>
          <div class="chat-bubble-text">${escapeHtml(message.text)}</div>
        </div>
      `;
    })
    .join('');
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function sendChatMessage() {
  const room = getCurrentRoom();
  if (!room) return;

  const text = chatInput.value.trim();
  if (!text) return;

  const player = getCurrentPlayer(room) || ensurePlayerInRoom(room);
  chatInput.value = '';

  if (room.round?.active && room.round.drawerId !== currentPlayerId) {
    if (text.toLowerCase() === room.round.word.toLowerCase()) {
      player.score += 100;
      scoreValue.textContent = player.score;
      appendChatMessage(room, {
        id: `guess-${Date.now()}`,
        playerId: currentPlayerId,
        playerName: player.name,
        text,
        kind: 'guess',
      });
      appendChatMessage(room, {
        id: `system-${Date.now()}`,
        playerId: 'system',
        playerName: 'System',
        text: `${player.name} guessed the word`,
        kind: 'system',
      });
      saveRooms();
      finishRound('correct');
      return;
    }
  }

  appendChatMessage(room, {
    id: `msg-${Date.now()}`,
    playerId: currentPlayerId,
    playerName: player.name,
    text,
    kind: 'message',
  });
  statusText.textContent = room.round?.active ? 'Message sent.' : 'Lobby chat updated.';
}

function renderRoomList() {
  syncRoomsState();
  if (!rooms.length) {
    publicRoomsList.innerHTML = '<p class="empty">No public rooms yet.</p>';
    return;
  }

  publicRoomsList.innerHTML = rooms
    .filter((room) => room.visibility === 'public' && room.players?.length)
    .map(
      (room) => `
        <div class="public-room-item">
          <span>${room.name}</span>
          <button class="secondary" data-code="${room.code}">Join ${room.code}</button>
        </div>
      `
    )
    .join('');

  publicRoomsList.querySelectorAll('button[data-code]').forEach((button) => {
    button.addEventListener('click', () => joinRoom(button.dataset.code));
  });
}

function renderLobbyUi() {
  const room = getCurrentRoom();
  if (!room) {
    roomLabel.textContent = 'Room code: --';
    playersText.textContent = 'Players will appear here.';
    roleText.textContent = 'Waiting...';
    renderBoardWordDisplay(room);
    return;
  }

  roomLabel.textContent = `Room code: ${room.code}`;
  const playerNames = room.players?.map((player) => player.name).filter(Boolean) || [];
  playersText.textContent = playerNames.length ? `Players: ${playerNames.join(', ')}` : 'Players: none';

  const me = getCurrentPlayer(room);
  if (me) {
    scoreValue.textContent = me.score;
  }
}

function renderGameUi() {
  const room = getCurrentRoom();
  if (!room) return;
  renderLobbyUi();
  renderHostSettings();

  if (!room.round?.active) {
    if (room.round?.showScores) {
      roleText.textContent = 'Scores';
      timerValue.textContent = '60s';
      statusText.textContent = 'Scores are shown for a moment.';
      updateToolButtons();
      renderScoreboard(room);
      renderChatMessages();
      return;
    }

    if (room.round?.revealed) {
      roleText.textContent = 'Round over';
      timerValue.textContent = '60s';
      statusText.textContent = `The word was ${room.round.word}.`;
      updateToolButtons();
      renderScoreboard(room);
      renderChatMessages();
      return;
    }
    roleText.textContent = 'Waiting...';
    timerValue.textContent = '60s';
    updateToolButtons();
    renderScoreboard(room);
    renderChatMessages();
    return;
  }

  const isDrawer = room.round.drawerId === currentPlayerId;
  const drawerName = getPlayerById(room, room.round.drawerId)?.name || 'Someone';
  roleText.textContent = isDrawer ? 'You are drawing' : `${drawerName} is drawing`;
  statusText.textContent = isDrawer ? 'Draw the word for your team.' : `Guess the word while ${drawerName} draws.`;
  chatInput.placeholder = isDrawer ? 'Chat with the room...' : 'Type a guess or message...';
  chatSendBtn.textContent = isDrawer ? 'Send' : 'Guess';
  updateToolButtons();
  renderScoreboard(room);
  renderChatMessages();
  const canvasData = room.round.canvasData;
  if (canvasData) {
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = canvasData;
  }
}

function startRound(force = false) {
  const room = getCurrentRoom();
  if (!room) return;
  ensurePlayerInRoom(room);
  ensureRoomDefaults(room);

  if (!force && room.round?.active && room.round.drawerId !== currentPlayerId) {
    statusText.textContent = 'Waiting for the next round.';
    return;
  }

  const nextDrawerId = getNextDrawer(room);
  const wordPool = getRoomWordPool(room);
  room.round = {
    active: true,
    drawerId: nextDrawerId,
    word: wordPool[Math.floor(Math.random() * wordPool.length)],
    startedAt: Date.now(),
    canvasData: '',
    revealed: false,
    showScores: false,
    scoreSummary: '',
    revealedIndices: [],
    nextRevealAt: null,
  };
  room.chat = [
    {
      id: `system-${Date.now()}`,
      playerId: 'system',
      playerName: 'System',
      text: `${getPlayerById(room, nextDrawerId)?.name || 'Someone'} is drawing now.`,
      kind: 'system',
    },
  ];
  room.updatedAt = Date.now();
  saveRooms();
  history = [];
  historyIndex = -1;
  initCanvas();
  renderGameUi();
  if (transitionTimerId) {
    clearTimeout(transitionTimerId);
    transitionTimerId = null;
  }
  if (timerId) clearInterval(timerId);
  timerId = setInterval(updateRoundUi, 1000);
  updateRoundUi();
  if (room.round.drawerId === currentPlayerId) {
    statusText.textContent = `You are drawing. Word: ${room.round.word}`;
  } else {
    const nextDrawerName = getPlayerById(room, room.round.drawerId)?.name || 'The next drawer';
    statusText.textContent = `${nextDrawerName} is drawing now.`;
  }
}

function showLobbyView() {
  lobbyPanel.classList.remove('hidden');
  gamePanel.classList.add('hidden');
}

function showGameView() {
  lobbyPanel.classList.add('hidden');
  gamePanel.classList.remove('hidden');
}

function createRoom() {
  const name = lobbyNameInput.value.trim() || 'Party Room';
  const visibility = document.querySelector('input[name="visibility"]:checked').value;
  const code = Math.random().toString(36).slice(2, 6).toUpperCase();
  syncRoomsState();
  const room = ensureRoomDefaults({
    code,
    name,
    visibility,
    createdAt: Date.now(),
    players: [],
    chat: [],
    round: { active: false },
    hostId: currentPlayerId,
  });
  ensurePlayerInRoom(room);
  rooms.push(room);
  currentRoom = room;
  saveRooms();
  renderRoomList();
  showGameView();
  renderGameUi();
  startRound(true);
}

function joinRoom(code) {
  const trimmed = (code || joinCodeInput.value).trim().toUpperCase();
  const room = rooms.find((item) => item.code.toUpperCase() === trimmed);
  if (!room) {
    statusText.textContent = 'That room code was not found.';
    return;
  }
  ensureRoomDefaults(room);
  if (!room.hostId && room.players.length) {
    room.hostId = room.players[0].id;
  }
  ensurePlayerInRoom(room);
  currentRoom = room;
  saveRooms();
  renderRoomList();
  showGameView();
  renderGameUi();
  if (!room.round?.active) {
    startRound(true);
  } else {
    statusText.textContent = `Joined ${room.name}.`;
  }
}

showCreateBtn.addEventListener('click', () => {
  createPanel.classList.remove('hidden');
  joinPanel.classList.add('hidden');
  showCreateBtn.classList.add('active');
  showJoinBtn.classList.remove('active');
});

showJoinBtn.addEventListener('click', () => {
  createPanel.classList.add('hidden');
  joinPanel.classList.remove('hidden');
  showJoinBtn.classList.add('active');
  showCreateBtn.classList.remove('active');
});

createLobbyBtn.addEventListener('click', createRoom);
joinLobbyBtn.addEventListener('click', () => joinRoom(joinCodeInput.value));
profileToggleBtn.addEventListener('click', () => toggleProfileOverlay());
closeProfileBtn.addEventListener('click', () => toggleProfileOverlay(false));
profileOverlay.addEventListener('click', (event) => {
  if (event.target === profileOverlay) toggleProfileOverlay(false);
});
createProfileBtn.addEventListener('click', createProfile);
useGuestBtn.addEventListener('click', useGuestProfile);
saveGoogleClientIdBtn.addEventListener('click', saveGoogleClientId);
googleSignInBtn.addEventListener('click', signInWithGoogle);
addFriendBtn.addEventListener('click', addFriend);
friendCodeInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') addFriend();
});
hostSettingsToggleBtn.addEventListener('click', () => toggleHostSettings());
closeSettingsBtn.addEventListener('click', () => toggleHostSettings(false));
settingsOverlay.addEventListener('click', (event) => {
  if (event.target === settingsOverlay) toggleHostSettings(false);
});
addWordBtn.addEventListener('click', addWordToList);
wordInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') addWordToList();
});
resetWordsBtn.addEventListener('click', resetWordList);

clearBtn.addEventListener('click', () => {
  if (getCurrentRoom()?.round?.drawerId !== currentPlayerId) return;
  clearCanvas();
  statusText.textContent = 'Canvas cleared.';
});

undoBtn.addEventListener('click', undo);
redoBtn.addEventListener('click', redo);
newRoundBtn.addEventListener('click', () => startRound(true));
backLobbyBtn.addEventListener('click', () => {
  showLobbyView();
  statusText.textContent = 'Back to lobby.';
});
saveSettingsBtn.addEventListener('click', saveHostSettings);
chatSendBtn.addEventListener('click', sendChatMessage);
chatInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') sendChatMessage();
});

toolButtons.forEach((button) => {
  button.addEventListener('click', () => setTool(button.dataset.tool));
});

colorPicker.addEventListener('input', (event) => {
  ctx.strokeStyle = event.target.value;
});

brushSize.addEventListener('input', () => {
  ctx.lineWidth = brushSize.value;
});

canvas.addEventListener('pointerdown', startDrawing);
canvas.addEventListener('pointermove', draw);
canvas.addEventListener('pointerup', stopDrawing);
canvas.addEventListener('pointerleave', stopDrawing);
canvas.addEventListener('pointercancel', stopDrawing);

document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const silentButtons = ['.tool-btn', '#chatSendBtn', '#undoBtn', '#redoBtn', '#clearBtn', '#saveSettingsBtn', '#resetWordsBtn', '#addWordBtn', '#saveGoogleClientIdBtn', '#googleSignInBtn', '#createProfileBtn', '#useGuestBtn', '#addFriendBtn', '#closeProfileBtn', '#closeSettingsBtn', '#hostSettingsToggleBtn', '#profileToggleBtn'];
  if (silentButtons.some((selector) => button.matches(selector))) return;
  playSound('ui');
});

window.addEventListener('load', () => {
  if (getStoredGoogleClientId()) {
    autoStartGoogleSignIn();
  }
});

window.addEventListener('storage', () => {
  syncRoomsState();
  renderRoomList();
  renderGameUi();
});

window.addEventListener('beforeunload', () => {
  const room = getCurrentRoom();
  if (room) {
    const player = room.players.find((entry) => entry.id === currentPlayerId);
    if (player) {
      player.active = false;
      player.lastSeen = Date.now();
      saveRooms();
    }
  }
});

playerNameInput.value = getStoredPlayerName();
rooms = loadRooms();
cleanupEmptyRooms();
initCanvas();
renderRoomList();
showLobbyView();
setTool('pencil');
updateToolButtons();
ensureProfile();
friends = loadFriends();
renderHostSettings();
renderProfileOverlay();
setInterval(heartbeat, 10000);
