import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

import { courses } from './content/index.js'

const here = dirname(fileURLToPath(import.meta.url))

export const DB_PATH = process.env.WENYUAN_DB || resolve(here, 'data/wenyuan.db')

mkdirSync(dirname(DB_PATH), { recursive: true })

export const db = new DatabaseSync(DB_PATH)
db.exec('PRAGMA journal_mode = WAL')
db.exec('PRAGMA foreign_keys = ON')

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  password      TEXT NOT NULL,
  track         TEXT,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id            TEXT PRIMARY KEY,
  track         TEXT NOT NULL,
  title         TEXT NOT NULL,
  subtitle      TEXT NOT NULL,
  description   TEXT NOT NULL,
  cover         TEXT NOT NULL,
  sort_order    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chapters (
  id            TEXT PRIMARY KEY,
  course_id     TEXT NOT NULL,
  name          TEXT NOT NULL,
  short_name    TEXT NOT NULL,
  page_range    TEXT NOT NULL,
  color         TEXT NOT NULL,
  soft_color    TEXT NOT NULL,
  sort_order    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS units (
  id            TEXT PRIMARY KEY,
  chapter_id    TEXT NOT NULL,
  name          TEXT NOT NULL,
  short_name    TEXT NOT NULL,
  sort_order    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS knowledge_points (
  id            TEXT PRIMARY KEY,
  course_id     TEXT NOT NULL,
  chapter_id    TEXT NOT NULL,
  unit_id       TEXT NOT NULL,
  name          TEXT NOT NULL,
  summary       TEXT NOT NULL,
  page          INTEGER NOT NULL,
  status        TEXT NOT NULL,
  sort_order    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS edges (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id     TEXT NOT NULL,
  source        TEXT NOT NULL,
  target        TEXT NOT NULL,
  label         TEXT,
  type          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id                TEXT PRIMARY KEY,
  course_id         TEXT NOT NULL,
  point_id          TEXT NOT NULL,
  type              TEXT NOT NULL,
  prompt            TEXT NOT NULL,
  hint              TEXT NOT NULL,
  reference         TEXT NOT NULL,
  page              INTEGER NOT NULL,
  criteria_json     TEXT NOT NULL,
  model_answer      TEXT NOT NULL,
  follow_up         TEXT NOT NULL,
  follow_up_answer  TEXT NOT NULL,
  misconception_json TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id                TEXT PRIMARY KEY,
  user_id           INTEGER NOT NULL,
  course_id         TEXT NOT NULL,
  mode              TEXT NOT NULL,
  difficulty        TEXT NOT NULL,
  question_ids_json TEXT NOT NULL,
  elapsed_seconds   INTEGER NOT NULL DEFAULT 0,
  started_at        TEXT NOT NULL,
  finished_at       TEXT
);

CREATE TABLE IF NOT EXISTS answers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id    TEXT NOT NULL,
  question_id   TEXT NOT NULL,
  answer        TEXT NOT NULL,
  score         INTEGER NOT NULL,
  level         TEXT NOT NULL,
  matched_json  TEXT NOT NULL,
  missing_json  TEXT NOT NULL,
  feedback      TEXT NOT NULL,
  caution       TEXT,
  created_at    TEXT NOT NULL,
  UNIQUE (session_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_points_course ON knowledge_points (course_id);
CREATE INDEX IF NOT EXISTS idx_questions_point ON questions (point_id);
CREATE INDEX IF NOT EXISTS idx_answers_session ON answers (session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id, started_at);
`

export function migrate() {
  db.exec(SCHEMA)
}

/**
 * 内容以代码为准：每次启动清空内容表后重建，保证题库与前端展示完全一致。
 * 用户、会话与答题记录不受影响。
 */
export function seedContent() {
  db.exec('BEGIN')
  try {
    for (const table of ['edges', 'questions', 'knowledge_points', 'units', 'chapters', 'courses']) {
      db.exec(`DELETE FROM ${table}`)
    }

    const insertCourse = db.prepare(
      'INSERT INTO courses (id, track, title, subtitle, description, cover, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    const insertChapter = db.prepare(
      'INSERT INTO chapters (id, course_id, name, short_name, page_range, color, soft_color, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
    const insertUnit = db.prepare(
      'INSERT INTO units (id, chapter_id, name, short_name, sort_order) VALUES (?, ?, ?, ?, ?)',
    )
    const insertPoint = db.prepare(
      'INSERT INTO knowledge_points (id, course_id, chapter_id, unit_id, name, summary, page, status, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    const insertEdge = db.prepare(
      'INSERT INTO edges (course_id, source, target, label, type) VALUES (?, ?, ?, ?, ?)',
    )
    const insertQuestion = db.prepare(
      'INSERT INTO questions (id, course_id, point_id, type, prompt, hint, reference, page, criteria_json, model_answer, follow_up, follow_up_answer, misconception_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )

    courses.forEach((course, courseIndex) => {
      insertCourse.run(
        course.id,
        course.track,
        course.title,
        course.subtitle,
        course.description,
        course.cover,
        courseIndex,
      )

      course.chapters.forEach((chapter, chapterIndex) => {
        insertChapter.run(
          chapter.id,
          course.id,
          chapter.name,
          chapter.shortName,
          chapter.range,
          chapter.color,
          chapter.softColor,
          chapterIndex,
        )
        chapter.units.forEach((unit, unitIndex) => {
          insertUnit.run(unit.id, chapter.id, unit.name, unit.shortName, unitIndex)
        })
      })

      course.points.forEach((point, pointIndex) => {
        insertPoint.run(
          point.id,
          course.id,
          point.chapterId,
          point.unitId,
          point.name,
          point.summary,
          point.page,
          point.status,
          pointIndex,
        )
      })

      course.edges.forEach((edge) => {
        insertEdge.run(course.id, edge.source, edge.target, edge.label ?? null, edge.type)
      })

      course.questions.forEach((question) => {
        insertQuestion.run(
          question.id,
          course.id,
          question.pointId,
          question.type,
          question.prompt,
          question.hint,
          question.reference,
          question.page,
          JSON.stringify(question.criteria),
          question.modelAnswer,
          question.followUp,
          question.followUpAnswer,
          question.misconception ? JSON.stringify(question.misconception) : null,
        )
      })
    })

    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function bootstrap() {
  migrate()
  seedContent()
}
