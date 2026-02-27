-- DB Schema
-- Enforce foreign keys
PRAGMA foreign_keys = ON;

BEGIN TRANSACTION;

-- Events table (stores events created from "Create Event" page)
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  title TEXT NOT NULL,
  short_desc TEXT NOT NULL,
  event_date TEXT NOT NULL,   -- YYYY-MM-DD
  start_time TEXT NOT NULL,   -- HH:MM
  end_time TEXT NOT NULL,     -- HH:MM
  location TEXT NOT NULL,     -- branch_1 | branch_2 | online

  total_tickets INTEGER NOT NULL CHECK (total_tickets >= 1),
  ticket_price REAL NOT NULL CHECK (ticket_price >= 0),

  details TEXT NOT NULL,

  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Admin table (stores admin credentials for teacher admin login)
CREATE TABLE IF NOT EXISTS admin (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seed a single admin account for marking/testing
-- Username: admin
-- Password (plaintext): admin123
-- NOTE: Password is stored as a bcrypt hash (not plaintext).
INSERT OR IGNORE INTO admin (id, username, password_hash)
VALUES (
  1,
  'admin',
  '$2b$10$ovQYWAhcawyj3mIX1laLgOf0lAdUAqes7S6rbXTSMvLUp/zCETecy'
);

CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  FOREIGN KEY (admin_id) REFERENCES admin(id) ON DELETE CASCADE
);

-- Students' credentials table (stores student login information)
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sessions for student logins
CREATE TABLE IF NOT EXISTS student_sessions (
  session_id TEXT PRIMARY KEY,
  student_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- Table for student bookings
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  event_id   INTEGER NOT NULL,
  student_id INTEGER NOT NULL,

  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 4),

  created_at TEXT NOT NULL DEFAULT (datetime('now')),

  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,

  -- prevents the same student registering for the same event multiple times
  UNIQUE (event_id, student_id)
);


COMMIT;
