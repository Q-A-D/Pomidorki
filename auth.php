<?php
session_start();
header('Content-Type: application/json');

error_reporting(E_ALL);
ini_set('display_errors', 1);

// --- Подключение к PostgreSQL через переменные окружения ---
$host = getenv('DB_HOST') ?: 'localhost';
$port = getenv('DB_PORT') ?: '5432';
$dbname = getenv('DB_NAME') ?: 'tomato_farm';
$username = getenv('DB_USER') ?: 'postgres';
$password = getenv('DB_PASSWORD') ?: '';

try {
    $pdo = new PDO("pgsql:host=$host;port=$port;dbname=$dbname", $username, $password);

    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch(PDOException $e) {
    echo json_encode(['success' => false, 'message' => 'Ошибка подключения к БД: ' . $e->getMessage()]);
    exit();
}

try {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(255) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL
        )
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS game_saves (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            current_state VARCHAR(50) DEFAULT 'empty',
            water_counter INTEGER DEFAULT 0,
            harvest_total INTEGER DEFAULT 0,
            total_water_actions INTEGER DEFAULT 0,
            UNIQUE(user_id)
        )
    ");
} catch(PDOException $e) {
   
    error_log("Ошибка создания таблиц: " . $e->getMessage());
}
$action = $_POST['action'] ?? '';

// --- Регистрация ---
if ($action === 'register') {
    $username = trim($_POST['username'] ?? '');
    $password = $_POST['password'] ?? '';

    if (empty($username) || empty($password)) {
        echo json_encode(['success' => false, 'message' => 'Заполните все поля']);
        exit();
    }

    if (strlen($password) < 6) {
        echo json_encode(['success' => false, 'message' => 'Пароль должен быть не менее 6 символов']);
        exit();
    }

    // Проверка существования пользователя
    $stmt = $pdo->prepare("SELECT id FROM users WHERE username = ?");
    $stmt->execute([$username]);
    if ($stmt->rowCount() > 0) {
        echo json_encode(['success' => false, 'message' => 'Пользователь с таким именем уже существует']);
        exit();
    }

    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    try {
        $stmt = $pdo->prepare("INSERT INTO users (username, password) VALUES (?, ?)");
        $stmt->execute([$username, $passwordHash]);

        $userId = $pdo->lastInsertId();
        $_SESSION['user_id'] = $userId;
        $_SESSION['username'] = $username;

        echo json_encode([
            'success' => true,
            'user' => ['id' => $userId, 'username' => $username],
            'message' => 'Регистрация успешна'
        ]);
    } catch(PDOException $e) {
        echo json_encode(['success' => false, 'message' => 'Ошибка регистрации: ' . $e->getMessage()]);
    }
    exit();
}

// --- Вход ---
if ($action === 'login') {
    $username = trim($_POST['username'] ?? '');
    $password = $_POST['password'] ?? '';

    if (empty($username) || empty($password)) {
        echo json_encode(['success' => false, 'message' => 'Введите логин и пароль']);
        exit();
    }

    $stmt = $pdo->prepare("SELECT * FROM users WHERE username = ?");
    $stmt->execute([$username]);

    if ($stmt->rowCount() === 0) {
        echo json_encode(['success' => false, 'message' => 'Пользователь не найден']);
        exit();
    }

    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!password_verify($password, $user['password'])) {
        echo json_encode(['success' => false, 'message' => 'Неверный пароль']);
        exit();
    }

    $_SESSION['user_id'] = $user['id'];
    $_SESSION['username'] = $user['username'];

    echo json_encode([
        'success' => true,
        'user' => ['id' => $user['id'], 'username' => $user['username']],
        'message' => 'Вход выполнен'
    ]);
    exit();
}

// --- Проверка сессии ---
if ($action === 'check_session') {
    if (isset($_SESSION['user_id'])) {
        echo json_encode([
            'success' => true,
            'user' => ['id' => $_SESSION['user_id'], 'username' => $_SESSION['username']]
        ]);
    } else {
        echo json_encode(['success' => false, 'message' => 'Нет активной сессии']);
    }
    exit();
}

// --- Выход ---
if ($action === 'logout') {
    session_destroy();
    echo json_encode(['success' => true, 'message' => 'Выход выполнен']);
    exit();
}

// --- Сохранение игры ---
if ($action === 'save_game') {
    if (!isset($_SESSION['user_id'])) {
        echo json_encode(['success' => false, 'message' => 'Не авторизован']);
        exit();
    }

    $userId = $_SESSION['user_id'];
    $currentState = $_POST['current_state'] ?? 'empty';
    $waterCounter = intval($_POST['water_counter'] ?? 0);
    $harvestTotal = intval($_POST['harvest_total'] ?? 0);
    $totalWaterActions = intval($_POST['total_water_actions'] ?? 0);

    try {
        // Проверяем, есть ли уже сохранение
        $stmt = $pdo->prepare("SELECT id FROM game_saves WHERE user_id = ?");
        $stmt->execute([$userId]);
        $existing = $stmt->fetch();

        if ($existing) {
            // Обновляем
            $stmt = $pdo->prepare("UPDATE game_saves SET current_state = ?, water_counter = ?, harvest_total = ?, total_water_actions = ? WHERE user_id = ?");
            $stmt->execute([$currentState, $waterCounter, $harvestTotal, $totalWaterActions, $userId]);
        } else {
            // Вставляем
            $stmt = $pdo->prepare("INSERT INTO game_saves (user_id, current_state, water_counter, harvest_total, total_water_actions) VALUES (?, ?, ?, ?, ?)");
            $stmt->execute([$userId, $currentState, $waterCounter, $harvestTotal, $totalWaterActions]);
        }

        echo json_encode(['success' => true, 'message' => 'Игра сохранена']);
    } catch(PDOException $e) {
        echo json_encode(['success' => false, 'message' => 'Ошибка сохранения: ' . $e->getMessage()]);
    }
    exit();
}

// --- Загрузка игры ---
if ($action === 'load_game') {
    if (!isset($_SESSION['user_id'])) {
        echo json_encode(['success' => false, 'message' => 'Не авторизован']);
        exit();
    }

    $userId = $_SESSION['user_id'];

    try {
        $stmt = $pdo->prepare("SELECT * FROM game_saves WHERE user_id = ?");
        $stmt->execute([$userId]);
        $save = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($save) {
            echo json_encode([
                'success' => true,
                'data' => [
                    'current_state' => $save['current_state'],
                    'water_counter' => intval($save['water_counter']),
                    'harvest_total' => intval($save['harvest_total']),
                    'total_water_actions' => intval($save['total_water_actions'])
                ]
            ]);
        } else {
            echo json_encode([
                'success' => true,
                'data' => null,
                'message' => 'Нет сохранения'
            ]);
        }
    } catch(PDOException $e) {
        echo json_encode(['success' => false, 'message' => 'Ошибка загрузки: ' . $e->getMessage()]);
    }
    exit();
}

// Если действие не распознано
echo json_encode(['success' => false, 'message' => 'Неизвестное действие']);
?>