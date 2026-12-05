const { credentials, expect, test } = require('./fixtures');

const articleTitle = 'Testing with Conduit';
const nav = (page) => page.getByRole('navigation').filter({ has: page.getByRole('link', { name: 'Home', exact: true }) });
const articleHeading = (page, name = articleTitle) => page.getByRole('heading', { name, exact: true });

async function signIn(page, password = credentials.password) {
  await page.getByPlaceholder('Email', { exact: true }).fill(credentials.email);
  await page.getByPlaceholder('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

async function openSignIn(page) {
  await page.goto('/');
  await nav(page).getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
}

async function signInFromHome(page) {
  await openSignIn(page);
  await signIn(page);
  await expect(nav(page).getByRole('link', { name: 'reader', exact: true })).toBeVisible();
}

test('shows invalid sign-in, then signs in and restores the session after reload', async ({ page }) => {
  await openSignIn(page);
  await signIn(page, 'wrong-password');
  await expect(page.getByText('email or password is invalid', { exact: true })).toBeVisible();
  await expect(nav(page).getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
  await signIn(page);
  await expect(nav(page).getByRole('link', { name: 'reader', exact: true })).toBeVisible();
  await page.reload();
  await expect(nav(page).getByRole('link', { name: 'reader', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Your Feed', exact: true })).toBeVisible();
});

test('registers through Sign up and enters the authenticated app', async ({ page }) => {
  await page.goto('/');
  await nav(page).getByRole('link', { name: 'Sign up', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign up', exact: true })).toBeVisible();
  await page.getByPlaceholder('Username', { exact: true }).fill('new-reader');
  await page.getByPlaceholder('Email', { exact: true }).fill('new-reader@example.test');
  await page.getByPlaceholder('Password', { exact: true }).fill(credentials.password);
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
  await expect(nav(page).getByRole('link', { name: 'new-reader', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Your Feed', exact: true })).toBeVisible();
});

test('paginates Global Feed and resets to the first page when filtering by tag', async ({ page }) => {
  await page.goto('/');
  await expect(articleHeading(page)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Your Feed', exact: true })).toBeHidden();
  await expect(articleHeading(page, 'Last page article')).toBeHidden();
  await page.getByRole('link', { name: '2', exact: true }).click();
  await expect(articleHeading(page, 'Last page article')).toBeVisible();
  await expect(articleHeading(page)).toBeHidden();

  await page.getByRole('link', { name: 'testing', exact: true }).click();
  await expect(articleHeading(page)).toBeVisible();
  await expect(articleHeading(page, 'Last page article')).toBeHidden();
  await expect(articleHeading(page, 'Guide 1')).toBeHidden();
  await expect(page.getByRole('link', { name: '2', exact: true })).toBeHidden();

  await page.getByRole('link', { name: 'Global Feed', exact: true }).click();
  await expect(articleHeading(page, 'Guide 1')).toBeVisible();
  await expect(page.getByRole('link', { name: '2', exact: true })).toBeVisible();
});

test('switches between the personal and global feeds when signed in', async ({ page }) => {
  await signInFromHome(page);
  await expect(articleHeading(page, 'Last page article')).toBeVisible();
  await expect(articleHeading(page)).toBeHidden();
  await page.getByRole('link', { name: 'Global Feed', exact: true }).click();
  await expect(articleHeading(page)).toBeVisible();
  await page.getByRole('link', { name: 'Your Feed', exact: true }).click();
  await expect(articleHeading(page, 'Last page article')).toBeVisible();
  await expect(articleHeading(page)).toBeHidden();
});

test('renders an article and its comments for guests and prompts them to sign in', async ({ page }) => {
  await page.goto('/');
  await articleHeading(page).click();
  await expect(articleHeading(page)).toBeVisible();
  await expect(page.locator('strong').getByText('formatted text', { exact: true })).toBeVisible();
  await expect(page.locator('del').getByText('strikethrough', { exact: true })).toBeVisible();
  await expect(page.getByText('An existing comment.', { exact: true })).toBeVisible();
  await expect(page.getByText(/to add comments on this article/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Post Comment' })).toBeHidden();
});

test('toggles follow and favorite on an article and adds and deletes an owned comment', async ({ page }) => {
  await signInFromHome(page);
  await page.getByRole('link', { name: 'Global Feed', exact: true }).click();
  await articleHeading(page).click();

  await page.getByRole('button', { name: 'Follow writer', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Unfollow writer', exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Unfollow writer', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Follow writer', exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Unfavorite Article (2)', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Favorite Article (1)', exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Favorite Article (1)', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Unfavorite Article (2)', exact: true }).first()).toBeVisible();

  const body = 'A new comment from the reader.';
  await page.getByPlaceholder('Write a comment...').fill(body);
  await page.getByRole('button', { name: 'Post Comment' }).click();
  await expect(page.getByText(body, { exact: true })).toBeVisible();
  await expect(page.getByPlaceholder('Write a comment...')).toBeEmpty();
  await page.getByRole('button', { name: 'Delete comment', exact: true }).click();
  await expect(page.getByText(body, { exact: true })).toBeHidden();
  await page.reload();
  await expect(page.getByText('An existing comment.', { exact: true })).toBeVisible();
  await expect(page.getByText(body, { exact: true })).toBeHidden();
});

test('creates, edits, and deletes an owned article through the editor', async ({ page }) => {
  await signInFromHome(page);
  await nav(page).getByRole('link', { name: 'New Article' }).click();
  const title = 'My new testing article';
  const updatedTitle = 'My updated testing article';
  await page.getByPlaceholder('Article Title').fill(title);
  await page.getByPlaceholder("What's this article about?").fill('A short summary');
  await page.getByPlaceholder('Write your article (in markdown)').fill('An article I can edit.');
  await page.getByPlaceholder('Enter tags').fill('browser');
  await page.getByPlaceholder('Enter tags').press('Enter');
  await expect(page.getByText('browser', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Publish Article' }).click();
  await expect(articleHeading(page, title)).toBeVisible();
  await expect(page.getByText('An article I can edit.', { exact: true })).toBeVisible();
  await expect(page.getByText('browser', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Edit Article', exact: true }).first().click();
  await expect(page.getByPlaceholder('Article Title')).toHaveValue(title);
  await expect(page.getByPlaceholder("What's this article about?")).toHaveValue('A short summary');
  await expect(page.getByPlaceholder('Write your article (in markdown)')).toHaveValue('An article I can edit.');
  await page.getByPlaceholder('Article Title').fill(updatedTitle);
  await page.getByPlaceholder('Write your article (in markdown)').fill('An updated body.');
  await page.getByRole('button', { name: 'Publish Article' }).click();
  await expect(articleHeading(page, updatedTitle)).toBeVisible();
  await expect(page.getByText('An updated body.', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Delete Article', exact: true }).first().click();
  await expect(page.getByRole('link', { name: 'Your Feed', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Global Feed', exact: true }).click();
  await expect(articleHeading(page)).toBeVisible();
  await expect(articleHeading(page, updatedTitle)).toBeHidden();
});

test('opens profile tabs, updates settings, and logs out', async ({ page }) => {
  await signInFromHome(page);
  await nav(page).getByRole('link', { name: 'reader', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'reader', exact: true })).toBeVisible();
  await expect(page.getByText('I read Conduit.', { exact: true })).toBeVisible();
  await expect(page.getByText('No articles are here... yet.', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Favorited Articles', exact: true }).click();
  await expect(articleHeading(page)).toBeVisible();
  await page.getByRole('link', { name: 'My Articles', exact: true }).click();
  await expect(page.getByText('No articles are here... yet.', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Edit Profile Settings' }).click();
  await expect(page.getByPlaceholder('Email', { exact: true })).toHaveValue(credentials.email);
  await page.getByPlaceholder('Short bio about you').fill('My updated profile bio.');
  await page.getByRole('button', { name: 'Update Settings' }).click();
  await expect(page.getByRole('heading', { name: 'reader', exact: true })).toBeVisible();
  await expect(page.getByText('My updated profile bio.', { exact: true })).toBeVisible();
  await nav(page).getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /logout/i }).click();
  await expect(nav(page).getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your Settings' })).toBeHidden();
});

test('opens legacy bookmarks and reloads clean article and profile routes', async ({ page }) => {
  await page.goto('/#!/article/testing-with-conduit');
  await expect(page).toHaveURL('/article/testing-with-conduit');
  await expect(articleHeading(page)).toBeVisible();
  await page.reload();
  await expect(articleHeading(page)).toBeVisible();

  await page.goto('/#/@writer/favorites');
  await expect(page).toHaveURL('/@writer/favorites');
  await expect(page.getByRole('heading', { name: 'writer', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Favorited Articles' })).toHaveClass(/active/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'writer', exact: true })).toBeVisible();
});

test('redirects guests and non-authors away from protected editor routes', async ({ page }) => {
  await page.goto('/editor');
  await expect(page).toHaveURL('/');
  await expect(page.getByPlaceholder('Article Title')).toBeHidden();

  await signInFromHome(page);
  await page.goto('/editor/testing-with-conduit');
  await expect(page).toHaveURL('/');
  await expect(page.getByPlaceholder('Article Title')).toBeHidden();
});
