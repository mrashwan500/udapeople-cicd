import bcrypt from 'bcrypt';
import cors from 'cors';
import express, { Response } from 'express';
import { AuthedRequest, requireAuth, signToken } from './auth';
import { config } from './config';
import { db, TodoRow, UserRow } from './db';

const SALT_ROUNDS = 10;

function toTodo(row: TodoRow) {
  return {
    id: row.id,
    title: row.title,
    completed: Boolean(row.completed),
    createdAt: row.created_at,
  };
}

function readCredentials(body: unknown): { email: string; password: string } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { email, password } = body as { email?: unknown; password?: unknown };
  if (typeof email !== 'string' || typeof password !== 'string') return null;
  if (!email.trim() || !password) return null;
  return { email: email.trim().toLowerCase(), password };
}

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.get('/health', (_req, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post('/auth/register', async (req, res: Response) => {
    const credentials = readCredentials(req.body);
    if (!credentials) {
      res.status(400).json({ error: 'email and password are required' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(credentials.email);
    if (existing) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }

    const passwordHash = await bcrypt.hash(credentials.password, SALT_ROUNDS);
    const result = db
      .prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
      .run(credentials.email, passwordHash);

    const userId = Number(result.lastInsertRowid);
    res.status(201).json({
      token: signToken(userId),
      user: { id: userId, email: credentials.email },
    });
  });

  app.post('/auth/login', async (req, res: Response) => {
    const credentials = readCredentials(req.body);
    if (!credentials) {
      res.status(400).json({ error: 'email and password are required' });
      return;
    }

    const user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(credentials.email) as UserRow | undefined;

    if (!user || !(await bcrypt.compare(credentials.password, user.password_hash))) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    res.json({
      token: signToken(user.id),
      user: { id: user.id, email: user.email },
    });
  });

  app.get('/todos', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM todos WHERE user_id = ? ORDER BY id DESC')
      .all(req.userId) as TodoRow[];
    res.json(rows.map(toTodo));
  });

  app.post('/todos', requireAuth, (req: AuthedRequest, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'title is required' });
      return;
    }

    const result = db
      .prepare('INSERT INTO todos (user_id, title) VALUES (?, ?)')
      .run(req.userId, title);
    const row = db
      .prepare('SELECT * FROM todos WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as TodoRow;

    res.status(201).json(toTodo(row));
  });

  app.patch('/todos/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    const row = db
      .prepare('SELECT * FROM todos WHERE id = ? AND user_id = ?')
      .get(id, req.userId) as TodoRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Todo not found' });
      return;
    }

    const { title, completed } = req.body ?? {};
    if (title !== undefined && (typeof title !== 'string' || !title.trim())) {
      res.status(400).json({ error: 'title must be a non-empty string' });
      return;
    }
    if (completed !== undefined && typeof completed !== 'boolean') {
      res.status(400).json({ error: 'completed must be a boolean' });
      return;
    }

    const nextTitle = title === undefined ? row.title : title.trim();
    const nextCompleted =
      completed === undefined ? row.completed : Number(completed);

    db.prepare('UPDATE todos SET title = ?, completed = ? WHERE id = ?').run(
      nextTitle,
      nextCompleted,
      id
    );

    const updated = db.prepare('SELECT * FROM todos WHERE id = ?').get(id) as TodoRow;
    res.json(toTodo(updated));
  });

  app.delete('/todos/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const result = db
      .prepare('DELETE FROM todos WHERE id = ? AND user_id = ?')
      .run(Number(req.params.id), req.userId);

    if (result.changes === 0) {
      res.status(404).json({ error: 'Todo not found' });
      return;
    }

    res.status(204).end();
  });

  return app;
}
