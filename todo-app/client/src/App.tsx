import { FormEvent, useEffect, useState } from 'react';
import { api, Todo } from './api';

const TOKEN_KEY = 'todo-app-token';
const EMAIL_KEY = 'todo-app-email';

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [email, setEmail] = useState(() => localStorage.getItem(EMAIL_KEY) ?? '');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setTodos([]);
      return;
    }
    api
      .listTodos(token)
      .then(setTodos)
      .catch((err: Error) => {
        setError(err.message);
        signOut();
      });
  }, [token]);

  function signOut() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setMode('login');
  }

  async function handleAuth(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const auth =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register(email, password);
      localStorage.setItem(TOKEN_KEY, auth.token);
      localStorage.setItem(EMAIL_KEY, auth.user.email);
      setPassword('');
      setToken(auth.token);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function addTodo(event: FormEvent) {
    event.preventDefault();
    if (!token || !newTitle.trim()) return;
    setError(null);
    try {
      const todo = await api.createTodo(token, newTitle.trim());
      setTodos((current) => [todo, ...current]);
      setNewTitle('');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function toggleTodo(todo: Todo) {
    if (!token) return;
    try {
      const updated = await api.updateTodo(token, todo.id, { completed: !todo.completed });
      setTodos((current) => current.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function removeTodo(todo: Todo) {
    if (!token) return;
    try {
      await api.deleteTodo(token, todo.id);
      setTodos((current) => current.filter((t) => t.id !== todo.id));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!token) {
    return (
      <main className="container">
        <h1>Todo App</h1>
        <form className="card" onSubmit={handleAuth}>
          <h2>{mode === 'login' ? 'Sign in' : 'Create an account'}</h2>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit">{mode === 'login' ? 'Sign in' : 'Register'}</button>
          <button
            type="button"
            className="link"
            onClick={() => {
              setError(null);
              setMode(mode === 'login' ? 'register' : 'login');
            }}
          >
            {mode === 'login' ? 'Need an account? Register' : 'Have an account? Sign in'}
          </button>
          {error && <p className="error">{error}</p>}
        </form>
      </main>
    );
  }

  return (
    <main className="container">
      <header className="header">
        <h1>Todo App</h1>
        <button type="button" className="link" onClick={signOut}>
          Sign out ({localStorage.getItem(EMAIL_KEY)})
        </button>
      </header>

      <form className="card" onSubmit={addTodo}>
        <div className="row">
          <input
            placeholder="What needs doing?"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button type="submit">Add</button>
        </div>
      </form>

      {error && <p className="error">{error}</p>}

      <ul className="todos">
        {todos.map((todo) => (
          <li key={todo.id} className={todo.completed ? 'done' : ''}>
            <label>
              <input
                type="checkbox"
                checked={todo.completed}
                onChange={() => toggleTodo(todo)}
              />
              <span>{todo.title}</span>
            </label>
            <button type="button" className="link" onClick={() => removeTodo(todo)}>
              Delete
            </button>
          </li>
        ))}
        {todos.length === 0 && <li className="empty">Nothing here yet.</li>}
      </ul>
    </main>
  );
}
