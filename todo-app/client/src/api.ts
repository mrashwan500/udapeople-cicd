const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';
// Set VITE_AUTH_HEADER=x-auth-token when serving the app behind a proxy that
// uses HTTP Basic auth; browsers skip the proxy credentials on requests that
// already carry an `Authorization` header.
const AUTH_HEADER = import.meta.env.VITE_AUTH_HEADER ?? 'authorization';

export interface Todo {
  id: number;
  title: string;
  completed: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: { id: number; email: string };
}

function authHeader(token: string): Record<string, string> {
  return AUTH_HEADER.toLowerCase() === 'authorization'
    ? { Authorization: `Bearer ${token}` }
    : { [AUTH_HEADER]: token };
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  // Resolving against `location.origin` drops any credentials the page URL
  // carries; fetch() rejects request URLs that include them.
  const url = new URL(path, API_URL || window.location.origin).toString();

  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? authHeader(options.token) : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (!res.ok) {
    const message = await res
      .json()
      .then((data: { error?: string }) => data.error)
      .catch(() => undefined);
    throw new Error(message ?? `Request failed with status ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  register: (email: string, password: string) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: { email, password },
    }),
  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),
  listTodos: (token: string) => request<Todo[]>('/todos', { token }),
  createTodo: (token: string, title: string) =>
    request<Todo>('/todos', { method: 'POST', body: { title }, token }),
  updateTodo: (token: string, id: number, patch: Partial<Pick<Todo, 'title' | 'completed'>>) =>
    request<Todo>(`/todos/${id}`, { method: 'PATCH', body: patch, token }),
  deleteTodo: (token: string, id: number) =>
    request<void>(`/todos/${id}`, { method: 'DELETE', token }),
};
