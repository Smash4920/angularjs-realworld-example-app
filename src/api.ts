export interface User {
  email: string;
  username: string;
  bio: string | null;
  image: string | null;
  token: string;
}

export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export interface ArticleInput {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

export interface Article extends ArticleInput {
  slug: string;
  createdAt: string;
  updatedAt: string;
  author: Profile;
  favorited: boolean;
  favoritesCount: number;
}

export interface Comment {
  id: number;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: Profile;
}

type ArticleQuery = { feed?: boolean; tag?: string; author?: string; favorited?: string; limit: number; offset: number };
type Credentials = { username?: string; email: string; password: string };
type Settings = Pick<User, 'email' | 'username' | 'bio' | 'image'> & { password?: string };

const apiBase = (import.meta.env.VITE_API_URL || 'https://conduit.productionready.io/api').replace(/\/+$/, '');
const tokenKey = 'jwtToken';
export const session = {
  get: () => localStorage.getItem(tokenKey),
  set: (token: string) => localStorage.setItem(tokenKey, token),
  clear: () => localStorage.removeItem(tokenKey),
};

class ApiError extends Error {
  constructor(public messages: string[]) {
    super(messages.join('; '));
  }
}

export function errorMessages(error: unknown) {
  return error instanceof ApiError ? error.messages : ['Could not reach the server. Please try again.'];
}

function readErrors(data: unknown, status: number): string[] {
  if (data && typeof data === 'object' && 'errors' in data && data.errors && typeof data.errors === 'object') {
    const messages = Object.entries(data.errors).flatMap(([field, values]) =>
      (Array.isArray(values) ? values : [values]).filter(value => typeof value === 'string').map(value => `${field} ${value}`),
    );
    if (messages.length) return messages;
  }
  return [`Request failed (${status}). Please try again.`];
}

async function request<T>(path: string, method = 'GET', body?: object, signal?: AbortSignal, expectBody = true): Promise<T> {
  const token = session.get();
  const headers = new Headers({ Accept: 'application/json' });
  if (token) headers.set('Authorization', `Token ${token}`);
  if (body) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${apiBase}${path}`, { method, headers, body: body && JSON.stringify(body), signal });
  if (!response.ok) {
    if (response.status === 401 && token && session.get() === token) {
      session.clear();
      window.dispatchEvent(new Event('conduit:unauthorized'));
    }
    const details: unknown = await response.json().catch(() => undefined);
    throw new ApiError(readErrors(details, response.status));
  }
  if (!expectBody) return undefined as T;
  return response.json();
}

const articlePath = (slug: string) => `/articles/${encodeURIComponent(slug)}`;
const profilePath = (username: string) => `/profiles/${encodeURIComponent(username)}`;

export const api = {
  authenticate: (register: boolean, user: Credentials) =>
    request<{ user: User }>(register ? '/users' : '/users/login', 'POST', { user }).then(data => data.user),
  user: (signal: AbortSignal) => request<{ user: User }>('/user', 'GET', undefined, signal).then(data => data.user),
  updateUser: (user: Settings) => request<{ user: User }>('/user', 'PUT', { user }).then(data => data.user),
  tags: (signal: AbortSignal) => request<{ tags: string[] }>('/tags', 'GET', undefined, signal).then(data => data.tags),
  articles: ({ feed, ...filters }: ArticleQuery, signal: AbortSignal) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) params.set(key, String(value));
    }
    return request<{ articles: Article[]; articlesCount: number }>(`/articles${feed ? '/feed' : ''}?${params}`, 'GET', undefined, signal);
  },
  article: (slug: string, signal: AbortSignal) => request<{ article: Article }>(articlePath(slug), 'GET', undefined, signal).then(data => data.article),
  saveArticle: (article: ArticleInput, slug?: string) =>
    request<{ article: Article }>(slug ? articlePath(slug) : '/articles', slug ? 'PUT' : 'POST', { article }).then(data => data.article),
  deleteArticle: (slug: string) => request<void>(articlePath(slug), 'DELETE', undefined, undefined, false),
  favorite: (article: Article) => request<{ article: Article }>(
    `${articlePath(article.slug)}/favorite`, article.favorited ? 'DELETE' : 'POST',
  ).then(data => data.article),
  profile: (username: string, signal: AbortSignal) =>
    request<{ profile: Profile }>(profilePath(username), 'GET', undefined, signal).then(data => data.profile),
  follow: (profile: Profile) => request<{ profile: Profile }>(
    `${profilePath(profile.username)}/follow`, profile.following ? 'DELETE' : 'POST',
  ).then(data => data.profile),
  comments: (slug: string, signal: AbortSignal) =>
    request<{ comments: Comment[] }>(`${articlePath(slug)}/comments`, 'GET', undefined, signal).then(data => data.comments),
  addComment: (slug: string, body: string) =>
    request<{ comment: Comment }>(`${articlePath(slug)}/comments`, 'POST', { comment: { body } }).then(data => data.comment),
  deleteComment: (slug: string, id: number) => request<void>(`${articlePath(slug)}/comments/${id}`, 'DELETE', undefined, undefined, false),
};
