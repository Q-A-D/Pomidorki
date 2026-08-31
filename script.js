let currentUser = null;

const State = {
    EMPTY: 'empty',
    SEED: 'seed',
    SPROUT: 'sprout',
    FLOWER: 'flower',
    FRUIT: 'fruit'
};

let currentState = State.EMPTY;
let waterCounter = 0;
let harvestTotal = 0;
let totalWaterActions = 0;

const stageMap = {
    [State.EMPTY]:   { emoji: '🌾', text: 'Грядка пуста' },
    [State.SEED]:    { emoji: '🌰', text: 'Семечко' },
    [State.SPROUT]:  { emoji: '🌱', text: 'Росток' },
    [State.FLOWER]:  { emoji: '🌸', text: 'Цветение' },
    [State.FRUIT]:   { emoji: '🍅', text: 'Помидоры созрели!' }
};

const WATER_TO_GROW = {
    [State.SEED]: 1,
    [State.SPROUT]: 2,
    [State.FLOWER]: 3,
};

document.addEventListener('DOMContentLoaded', function() {
    checkSession();
    bindEvents();
    updateUI();
});

async function checkSession() {
    try {
        const formData = new FormData();
        formData.append('action', 'check_session');
        
        const response = await fetch('auth.php', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success && data.user) {
            currentUser = data.user;
            document.getElementById('username').textContent = currentUser.username;
            document.getElementById('authModal').style.display = 'none';
            await loadGame();
        } else {
            document.getElementById('authModal').style.display = 'flex';
        }
    } catch (error) {
        console.error('Ошибка:', error);
        document.getElementById('authModal').style.display = 'flex';
    }
}

function showRegister() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('registerForm').style.display = 'block';
    document.getElementById('authMessage').textContent = '';
}

function showLogin() {
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('registerForm').style.display = 'none';
    document.getElementById('authMessage').textContent = '';
}

async function register() {
    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value;
    
    if (!username || !password) {
        showMessage('Заполните все поля!', 'red');
        return;
    }
    
    if (password.length < 6) {
        showMessage('Пароль должен быть не менее 6 символов', 'red');
        return;
    }
    
    const formData = new FormData();
    formData.append('action', 'register');
    formData.append('username', username);
    formData.append('password', password);
    
    try {
        const response = await fetch('auth.php', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            document.getElementById('username').textContent = currentUser.username;
            document.getElementById('authModal').style.display = 'none';
            showMessage('Регистрация успешна!', 'green');
            updateUI();
        } else {
            showMessage(data.message || 'Ошибка регистрации', 'red');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка соединения с сервером', 'red');
    }
}

async function login() {
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    if (!username || !password) {
        showMessage('Введите логин и пароль!', 'red');
        return;
    }
    
    const formData = new FormData();
    formData.append('action', 'login');
    formData.append('username', username);
    formData.append('password', password);
    
    try {
        const response = await fetch('auth.php', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            document.getElementById('username').textContent = currentUser.username;
            document.getElementById('authModal').style.display = 'none';
            showMessage('Вход выполнен!', 'green');
            await loadGame();
        } else {
            showMessage(data.message || 'Неверные данные', 'red');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showMessage('Ошибка соединения с сервером', 'red');
    }
}

async function logout() {
    const formData = new FormData();
    formData.append('action', 'logout');
    
    try {
        await fetch('auth.php', {
            method: 'POST',
            body: formData
        });
        
        currentUser = null;
        document.getElementById('username').textContent = '';
        document.getElementById('authModal').style.display = 'flex';
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

async function saveGame() {
    if (!currentUser) {
        showSaveMessage('Сначала войдите!', 'red');
        return;
    }
    
    const formData = new FormData();
    formData.append('action', 'save_game');
    formData.append('current_state', currentState);
    formData.append('water_counter', waterCounter);
    formData.append('harvest_total', harvestTotal);
    formData.append('total_water_actions', totalWaterActions);
    
    try {
        const response = await fetch('auth.php', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            showSaveMessage('✅ Игра сохранена!', 'green');
        } else {
            showSaveMessage(data.message || 'Ошибка сохранения', 'red');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showSaveMessage('Ошибка соединения', 'red');
    }
}

async function loadGame() {
    if (!currentUser) return;
    
    const formData = new FormData();
    formData.append('action', 'load_game');
    
    try {
        const response = await fetch('auth.php', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success && data.data) {
            currentState = data.data.current_state || State.EMPTY;
            waterCounter = data.data.water_counter || 0;
            harvestTotal = data.data.harvest_total || 0;
            totalWaterActions = data.data.total_water_actions || 0;
            showSaveMessage('✅ Прогресс загружен!', 'green');
            setTimeout(() => {
                document.getElementById('saveMessage').textContent = '';
            }, 2000);
        }
        
        updateUI();
    } catch (error) {
        console.error('Ошибка загрузки:', error);
    }
}

function showMessage(message, color) {
    const messageElement = document.getElementById('authMessage');
    messageElement.textContent = message;
    messageElement.style.color = color;
    
    setTimeout(() => {
        messageElement.textContent = '';
    }, 3000);
}

function showSaveMessage(message, color) {
    const messageElement = document.getElementById('saveMessage');
    if (messageElement) {
        messageElement.textContent = message;
        messageElement.style.color = color;
        
        setTimeout(() => {
            messageElement.textContent = '';
        }, 3000);
    }
}

function updateUI() {
    const info = stageMap[currentState] || stageMap[State.EMPTY];
    document.getElementById('plantEmoji').textContent = info.emoji;
    document.getElementById('plantStatus').textContent = info.text;
    document.getElementById('harvestCount').textContent = harvestTotal;
    document.getElementById('waterCount').textContent = totalWaterActions;
    
    document.getElementById('plantBtn').disabled = (currentState !== State.EMPTY);
    document.getElementById('waterBtn').disabled = (currentState === State.EMPTY || currentState === State.FRUIT);
    document.getElementById('harvestBtn').disabled = (currentState !== State.FRUIT);
}

function bindEvents() {
    document.getElementById('plantBtn').onclick = plantSeed;
    document.getElementById('waterBtn').onclick = waterPlant;
    document.getElementById('harvestBtn').onclick = harvest;
}

function plantSeed() {
    if (currentState !== State.EMPTY) return;
    currentState = State.SEED;
    waterCounter = 0;
    updateUI();
    saveGame();
}

function waterPlant() {
    if (currentState === State.EMPTY || currentState === State.FRUIT) return;
    
    waterCounter++;
    totalWaterActions++;
    
    const needed = WATER_TO_GROW[currentState];
    if (needed !== undefined && waterCounter >= needed) {
        advanceStage();
    } else {
        updateUI();
        saveGame();
    }
}

function advanceStage() {
    let nextState;
    switch (currentState) {
        case State.SEED: nextState = State.SPROUT; break;
        case State.SPROUT: nextState = State.FLOWER; break;
        case State.FLOWER: nextState = State.FRUIT; break;
        default: return;
    }
    
    waterCounter = 0;
    currentState = nextState;
    updateUI();
    saveGame();
}

function harvest() {
    if (currentState !== State.FRUIT) return;
    
    const harvestAmount = Math.floor(Math.random() * 3) + 1;
    harvestTotal += harvestAmount;
    currentState = State.EMPTY;
    waterCounter = 0;
    
    updateUI();
    saveGame();
    
    const originalText = document.getElementById('plantStatus').textContent;
    document.getElementById('plantStatus').textContent = `🍅 +${harvestAmount} помидор!`;
    
    setTimeout(() => {
        if (currentState === State.EMPTY) {
            document.getElementById('plantStatus').textContent = stageMap[State.EMPTY].text;
        }
    }, 1200);
}