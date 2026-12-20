'use strict';
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { PERSONALITY_QUESTIONS } = require('./data/personality');
const { CAREERS } = require('./data/careers');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS personality_questions (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  question_text TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS personality_options (
  question_id INTEGER NOT NULL REFERENCES personality_questions(id) ON DELETE CASCADE,
  option_index INTEGER NOT NULL,
  option_text TEXT NOT NULL,
  PRIMARY KEY (question_id, option_index)
);
CREATE TABLE IF NOT EXISTS personality_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('in_progress','completed')),
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);
CREATE TABLE IF NOT EXISTS personality_responses (
  attempt_id INTEGER NOT NULL REFERENCES personality_attempts(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES personality_questions(id),
  option_index INTEGER NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (attempt_id, question_id)
);
CREATE TABLE IF NOT EXISTS career_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  group_slug TEXT NOT NULL,
  group_name TEXT NOT NULL,
  description TEXT NOT NULL,
  involves TEXT NOT NULL,
  skills TEXT NOT NULL,
  display_order INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS career_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  career_id INTEGER NOT NULL REFERENCES career_categories(id) ON DELETE CASCADE,
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq','open')),
  question_text TEXT NOT NULL,
  placeholder TEXT,
  correct_option INTEGER,
  display_order INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS career_options (
  question_id INTEGER NOT NULL REFERENCES career_questions(id) ON DELETE CASCADE,
  option_index INTEGER NOT NULL,
  option_text TEXT NOT NULL,
  PRIMARY KEY (question_id, option_index)
);
CREATE TABLE IF NOT EXISTS career_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  career_id INTEGER NOT NULL REFERENCES career_categories(id),
  status TEXT NOT NULL CHECK (status IN ('in_progress','completed')),
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);
CREATE TABLE IF NOT EXISTS career_responses (
  attempt_id INTEGER NOT NULL REFERENCES career_attempts(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES career_questions(id),
  option_index INTEGER,
  text_answer TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (attempt_id, question_id)
);
`;

// correct_option is stored server-side only. It is never included in any API response.
function seed(db) {
  db.transaction(() => {
    if (!db.prepare('SELECT 1 FROM personality_questions LIMIT 1').get()) {
      const insQ = db.prepare('INSERT INTO personality_questions (id, title, question_text, display_order) VALUES (?, ?, ?, ?)');
      const insO = db.prepare('INSERT INTO personality_options (question_id, option_index, option_text) VALUES (?, ?, ?)');
      PERSONALITY_QUESTIONS.forEach((q, i) => {
        insQ.run(i + 1, q.title, q.text, i + 1);
        q.options.forEach((o, j) => insO.run(i + 1, j, o));
      });
    }
    if (!db.prepare('SELECT 1 FROM career_categories LIMIT 1').get() && CAREERS.length) {
      const insC = db.prepare('INSERT INTO career_categories (slug, name, group_slug, group_name, description, involves, skills, display_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      const insQ = db.prepare('INSERT INTO career_questions (career_id, question_type, question_text, placeholder, correct_option, display_order) VALUES (?, ?, ?, ?, ?, ?)');
      const insO = db.prepare('INSERT INTO career_options (question_id, option_index, option_text) VALUES (?, ?, ?)');
      CAREERS.forEach((c, ci) => {
        const cid = insC.run(c.slug, c.name, c.group, c.groupName, c.description, JSON.stringify(c.involves), JSON.stringify(c.skills), ci + 1).lastInsertRowid;
        c.questions.forEach((q, qi) => {
          const isOpen = q.t === 'open';
          const qid = insQ.run(cid, isOpen ? 'open' : 'mcq', q.q,
            isOpen ? 'Share your thoughts in a few sentences. There is no wrong answer.' : null,
            isOpen ? null : q.a, qi + 1).lastInsertRowid;
          if (!isOpen) q.o.forEach((o, oi) => insO.run(qid, oi, o));
        });
      });
    }
  })();
}

function openDb(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  seed(db);
  require('./lib/extra').setup(db);
  return db;
}

module.exports = { openDb };
