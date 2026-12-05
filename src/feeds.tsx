import { useCallback, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api, type Article, type Profile } from './api';
import { useAuth } from './auth';
import {
  ArticleMeta, Avatar, Errors, FavoriteButton, FollowButton, Icon, LocalLink, TagList,
  articleUrl, profileUrl, useAuthedAction, useResource, useTitle,
} from './ui';

function ArticlePreview({ initial }: { initial: Article }) {
  const [article, setArticle] = useState(initial);
  const favorite = useAuthedAction();
  return (
    <div className="article-preview">
      <ArticleMeta article={article}>
        <FavoriteButton article={article} compact pending={favorite.pending} onClick={() => favorite.run(async () => setArticle(await api.favorite(article)))} />
      </ArticleMeta>
      <Errors messages={favorite.errors} />
      <Link to={articleUrl(article.slug)} className="preview-link">
        <h1>{article.title}</h1>
        <p>{article.description}</p>
        <span>Read more...</span>
        <TagList tags={article.tagList} />
      </Link>
    </div>
  );
}

function ArticleList({ limit, feed, tag, author, favorited }: {
  limit: number; feed?: boolean; tag?: string; author?: string; favorited?: string;
}) {
  const [page, setPage] = useState(1);
  const load = useCallback((signal: AbortSignal) =>
    api.articles({ feed, tag, author, favorited, limit, offset: limit * (page - 1) }, signal),
  [feed, tag, author, favorited, limit, page]);
  const result = useResource(load);
  if (!result) return <div className="article-preview">Loading articles...</div>;
  if (!result.data) return <Errors messages={result.errors} />;
  const { articles, articlesCount } = result.data;
  const pageCount = Math.ceil(articlesCount / limit);

  return (
    <>
      {articles.map(article => <ArticlePreview key={article.slug} initial={article} />)}
      {!articles.length && <div className="article-preview">No articles are here... yet.</div>}
      {pageCount > 1 && (
        <nav aria-label="Article pages">
          <ul className="pagination">
            {Array.from({ length: pageCount }, (_, index) => index + 1).map(number => (
              <li key={number} className={`page-item${number === page ? ' active' : ''}`}>
                <LocalLink className="page-link" current={number === page ? 'page' : undefined} onClick={() => setPage(number)}>{number}</LocalLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

export function HomePage() {
  useTitle('Home');
  const { user } = useAuth();
  const tags = useResource(api.tags);
  const [feed, setFeed] = useState<'personal' | 'global'>(user ? 'personal' : 'global');
  const [tag, setTag] = useState<string>();
  function select(next: typeof feed, nextTag?: string) {
    setFeed(next);
    setTag(nextTag);
  }
  return (
    <div className="home-page">
      {!user && <div className="banner"><div className="container">
        <h1 className="logo-font">conduit</h1>
        <p>A place to share your knowledge.</p>
      </div></div>}
      <div className="container page"><div className="row">
        <div className="col-md-9">
          <div className="feed-toggle"><ul className="nav nav-pills outline-active">
            {user && <li className="nav-item">
              <LocalLink className={`nav-link${feed === 'personal' ? ' active' : ''}`} onClick={() => select('personal')}>Your Feed</LocalLink>
            </li>}
            <li className="nav-item">
              <LocalLink className={`nav-link${feed === 'global' && !tag ? ' active' : ''}`} onClick={() => select('global')}>Global Feed</LocalLink>
            </li>
            {tag && <li className="nav-item">
              <LocalLink className="nav-link active" current="true" onClick={() => select('global', tag)}><Icon name="pound" /> {tag}</LocalLink>
            </li>}
          </ul></div>
          <ArticleList key={`${feed}:${tag ?? ''}`} limit={10} feed={feed === 'personal'} tag={tag} />
        </div>
        <div className="col-md-3"><div className="sidebar">
          <p>Popular Tags</p>
          {!tags && <div>Loading tags...</div>}
          <Errors messages={tags?.errors} />
          {tags?.data?.length ? <div className="tag-list">
            {tags.data.map(name => <LocalLink key={name} className="tag-default tag-pill" onClick={() => select('global', name)}>{name}</LocalLink>)}
          </div> : tags?.data && <div className="post-preview">No tags are here... yet.</div>}
        </div></div>
      </div></div>
    </div>
  );
}

function ProfileView({ initial, favorites }: { initial: Profile; favorites: boolean }) {
  const [profile, setProfile] = useState(initial);
  const { user } = useAuth();
  const follow = useAuthedAction();
  const url = profileUrl(profile.username);
  return (
    <div className="profile-page">
      <div className="user-info"><div className="container"><div className="row"><div className="col-xs-12 col-md-10 offset-md-1">
        <Avatar image={profile.image} className="user-img" />
        <h4>{profile.username}</h4>
        <p>{profile.bio}</p>
        {profile.username === user?.username
          ? <Link to="/settings" className="btn btn-sm btn-outline-secondary action-btn"><Icon name="gear-a" /> Edit Profile Settings</Link>
          : <FollowButton profile={profile} pending={follow.pending} onClick={() => follow.run(async () => setProfile(await api.follow(profile)))} />}
        <Errors messages={follow.errors} />
      </div></div></div></div>
      <div className="container"><div className="row"><div className="col-xs-12 col-md-10 offset-md-1">
        <div className="articles-toggle"><ul className="nav nav-pills outline-active">
          <li className="nav-item"><Link className={`nav-link${!favorites ? ' active' : ''}`} to={url}>My Articles</Link></li>
          <li className="nav-item"><Link className={`nav-link${favorites ? ' active' : ''}`} to={`${url}/favorites`}>Favorited Articles</Link></li>
        </ul></div>
        <ArticleList key={String(favorites)} limit={5} author={favorites ? undefined : profile.username} favorited={favorites ? profile.username : undefined} />
      </div></div></div>
    </div>
  );
}

export function ProfilePage({ username, favorites }: { username: string; favorites: boolean }) {
  useTitle(favorites ? 'Favorites' : 'Profile');
  const load = useCallback((signal: AbortSignal) => api.profile(username, signal), [username]);
  const result = useResource(load);
  if (!result) return null;
  if (!result.data) return <Navigate to="/" replace />;
  return <ProfileView key={username} initial={result.data} favorites={favorites} />;
}
