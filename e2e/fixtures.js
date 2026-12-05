const { test: base, expect } = require('@playwright/test');

const credentials = { email: 'reader@example.test', password: 'example-password' };
const token = 'test-token';
const date = '2025-01-15T12:00:00.000Z';
const image = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';

function createApi() {
  let user = { username: 'reader', email: credentials.email, bio: 'I read Conduit.', image, token };
  const profile = { username: 'writer', bio: 'I write about testing.', image, following: false };
  const followedAuthor = { username: 'guide-writer', bio: '', image, following: true };
  const userProfile = () => ({ username: user.username, bio: user.bio, image: user.image, following: false });
  const makeArticle = (fields) => ({
    author: profile,
    body: 'This body renders **formatted text** and ~~strikethrough~~.',
    description: 'An article description',
    tagList: ['testing'],
    createdAt: date,
    updatedAt: date,
    favorited: false,
    favoritesCount: 2,
    ...fields,
  });
  const articles = [
    makeArticle({ slug: 'testing-with-conduit', title: 'Testing with Conduit', favorited: true }),
    ...Array.from({ length: 9 }, (_, i) => makeArticle({
      slug: `guide-${i + 1}`, title: `Guide ${i + 1}`, tagList: ['guides'],
    })),
    makeArticle({ slug: 'last-page', title: 'Last page article', tagList: ['guides'], author: followedAuthor }),
  ];
  const comments = new Map([
    ['testing-with-conduit', [{ id: 1, body: 'An existing comment.', createdAt: date, updatedAt: date, author: profile }]],
  ]);
  let nextCommentId = 2;
  const unexpected = [];

  function respond(request, path, query) {
    const method = request.method();
    const route = `${method} ${path}`;
    const signedIn = request.headers().authorization === `Token ${token}`;
    const data = request.postDataJSON();
    const ok = (json) => ({ json });
    const error = (status, errors) => ({ status, json: { errors } });
    const authRequired = () => error(403, { authorization: ['required'] });
    const notFound = () => error(404, { resource: ['not found'] });

    switch (route) {
      case 'POST /users/login':
        return data?.user?.email === user.email && data?.user?.password === credentials.password
          ? ok({ user })
          : error(422, { 'email or password': ['is invalid'] });
      case 'POST /users':
        if (!data?.user?.username || !data.user.email || !data.user.password) {
          return error(422, { user: ['is incomplete'] });
        }
        user = { ...user, username: data.user.username, email: data.user.email };
        return ok({ user });
      case 'GET /user':
        return signedIn ? ok({ user }) : authRequired();
      case 'PUT /user': {
        if (!signedIn) return authRequired();
        const { username, email, image, bio } = data.user;
        user = { ...user, username, email, image, bio };
        return ok({ user });
      }
      case 'GET /tags':
        return ok({ tags: ['testing', 'guides'] });
      case 'GET /articles/feed':
      case 'GET /articles': {
        if (path.endsWith('/feed') && !signedIn) return authRequired();
        const matches = articles.filter((article) =>
          (!path.endsWith('/feed') || article.author.following) &&
          (!query.has('tag') || article.tagList.includes(query.get('tag'))) &&
          (!query.has('author') || article.author.username === query.get('author')) &&
          (!query.has('favorited') || (article.favorited && query.get('favorited') === user.username)));
        const offset = Number(query.get('offset') ?? 0);
        const limit = Number(query.get('limit') ?? 20);
        if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1) {
          unexpected.push(`${route}?${query}`);
          return error(422, { pagination: ['is invalid'] });
        }
        return ok({ articles: matches.slice(offset, offset + limit), articlesCount: matches.length });
      }
      case 'POST /articles': {
        if (!signedIn) return authRequired();
        const { title, description, body, tagList } = data.article;
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const article = makeArticle({
          slug, title, description, body, tagList, author: userProfile(), favoritesCount: 0,
        });
        articles.unshift(article);
        return ok({ article });
      }
    }

    const [, resource, id, action, child] = path.split('/');
    if (resource === 'profiles') {
      const target = [profile, followedAuthor].find((entry) => entry.username === id)
        ?? (id === user.username ? userProfile() : null);
      if (!target) return notFound();
      if (method === 'GET' && !action) return ok({ profile: target });
      if (action === 'follow' && ['POST', 'DELETE'].includes(method)) {
        if (!signedIn) return authRequired();
        target.following = method === 'POST';
        return ok({ profile: target });
      }
    }

    if (resource === 'articles') {
      const article = articles.find(({ slug }) => slug === id);
      if (!article) return notFound();
      const thread = comments.get(id) ?? [];
      if (method === 'GET' && !action) return ok({ article });
      if (method === 'GET' && action === 'comments') return ok({ comments: thread });
      if (!signedIn) return authRequired();

      if (!action && ['PUT', 'DELETE'].includes(method)) {
        if (article.author.username !== user.username) return authRequired();
        if (method === 'DELETE') {
          articles.splice(articles.indexOf(article), 1);
          return { status: 204 };
        }
        const { title, description, body, tagList } = data.article;
        Object.assign(article, { title, description, body, tagList });
        return ok({ article });
      }
      if (action === 'favorite' && ['POST', 'DELETE'].includes(method)) {
        const favored = method === 'POST';
        if (article.favorited !== favored) article.favoritesCount += favored ? 1 : -1;
        article.favorited = favored;
        return ok({ article });
      }
      if (action === 'comments' && method === 'POST') {
        const comment = {
          id: nextCommentId++, body: data.comment.body, createdAt: date, updatedAt: date, author: userProfile(),
        };
        comments.set(id, [comment, ...thread]);
        return ok({ comment });
      }
      if (action === 'comments' && method === 'DELETE') {
        const target = thread.find((comment) => comment.id === Number(child));
        if (!target) return notFound();
        if (target.author.username !== user.username) return authRequired();
        comments.set(id, thread.filter((comment) => comment !== target));
        return { status: 204 };
      }
    }
    unexpected.push(route);
    return notFound();
  }

  return { respond, unexpected };
}

const test = base.extend({
  api: [async ({ context, baseURL }, use) => {
    const fixture = createApi();
    const origin = new URL(baseURL).origin;
    await context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname.startsWith('/api/')) {
        return route.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          ...fixture.respond(request, url.pathname.slice(4), url.searchParams),
        });
      }
      return url.origin === origin ? route.continue() : route.abort();
    });
    await use(fixture);
    expect(fixture.unexpected, 'unexpected API requests').toEqual([]);
  }, { auto: true }],
});

module.exports = { credentials, expect, test };
