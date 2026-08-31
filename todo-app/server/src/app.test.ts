import fs from 'fs';
import os from 'os';
import path from 'path';

const testDbFile = path.join(
  fs.mkdtempSync(path.join(os.tmpdir(), 'todo-app-test-')),
  'test.db'
);
process.env.DATABASE_FILE = testDbFile;
process.env.JWT_SECRET = 'test-secret';

import request from 'supertest';
import { createApp } from './app';
import { db } from './db';

const app = createApp();
const credentials = { email: 'user@example.com', password: 'sup3rsecret' };

afterAll(() => {
  db.close();
  fs.rmSync(path.dirname(testDbFile), { recursive: true, force: true });
});

describe('health', () => {
  it('reports ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('auth', () => {
  it('registers a new user and returns a token', async () => {
    const res = await request(app).post('/auth/register').send(credentials);
    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe(credentials.email);
  });

  it('rejects duplicate registration', async () => {
    const res = await request(app).post('/auth/register').send(credentials);
    expect(res.status).toBe(409);
  });

  it('logs in with valid credentials', async () => {
    const res = await request(app).post('/auth/login').send(credentials);
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
  });

  it('rejects a wrong password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ ...credentials, password: 'wrong' });
    expect(res.status).toBe(401);
  });
});

describe('todos', () => {
  let token: string;

  beforeAll(async () => {
    const res = await request(app).post('/auth/login').send(credentials);
    token = res.body.token;
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/todos');
    expect(res.status).toBe(401);
  });

  it('accepts the token via the X-Auth-Token header', async () => {
    const res = await request(app).get('/todos').set('X-Auth-Token', token);
    expect(res.status).toBe(200);
  });

  it('creates, lists, toggles and deletes todos', async () => {
    const created = await request(app)
      .post('/todos')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Buy milk' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ title: 'Buy milk', completed: false });

    const listed = await request(app)
      .get('/todos')
      .set('Authorization', `Bearer ${token}`);
    expect(listed.status).toBe(200);
    expect(listed.body).toHaveLength(1);

    const toggled = await request(app)
      .patch(`/todos/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ completed: true });
    expect(toggled.status).toBe(200);
    expect(toggled.body.completed).toBe(true);

    const deleted = await request(app)
      .delete(`/todos/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(204);

    const empty = await request(app)
      .get('/todos')
      .set('Authorization', `Bearer ${token}`);
    expect(empty.body).toEqual([]);
  });
});
