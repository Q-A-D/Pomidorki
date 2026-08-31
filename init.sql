-- users
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL
);

-- game_saves
CREATE TABLE IF NOT EXISTS game_saves (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    current_state VARCHAR(50) DEFAULT 'empty',
    water_counter INTEGER DEFAULT 0,
    harvest_total INTEGER DEFAULT 0,
    total_water_actions INTEGER DEFAULT 0,
    UNIQUE(user_id)
);