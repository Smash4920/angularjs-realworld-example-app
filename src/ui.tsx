import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { errorMessages, type Article, type Profile } from './api';
import { useAuth } from './auth';

export const articleUrl = (slug: string) => `/article/${encodeURIComponent(slug)}`;
export const editorUrl = (slug: string) => `/editor/${encodeURIComponent(slug)}`;
export const profileUrl = (username: string) => `/@${encodeURIComponent(username)}`;

export function useTitle(title: string) {
  useEffect(() => { document.title = `${title} \u2014 Conduit`; }, [title]);
}

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<{ load: typeof load; data?: T; errors?: string[] }>();
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      data => { if (!controller.signal.aborted) setResult({ load, data }); },
      error => { if (!controller.signal.aborted) setResult({ load, errors: errorMessages(error) }); },
    );
    return () => controller.abort();
  }, [load]);
  return result?.load === load ? result : undefined;
}

export function useAction() {
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  async function run(action: () => Promise<void>) {
    if (pending) return;
    setPending(true);
    setErrors([]);
    try {
      await action();
    } catch (error) {
      setErrors(errorMessages(error));
    } finally {
      setPending(false);
    }
  }
  return { run, pending, errors };
}

export function useAuthedAction() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const action = useAction();
  return {
    ...action,
    run: (callback: () => Promise<void>) => user ? action.run(callback) : navigate('/register'),
  };
}

export function Errors({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <ul className="error-messages" role="alert">{messages.map((message, index) => (
    <li key={index}>{message}</li>
  ))}</ul>;
}

export function Icon({ name }: { name: string }) {
  return <i className={`ion-${name}`} aria-hidden="true" />;
}

export function Avatar({ image, className }: { image: string | null; className?: string }) {
  return <img src={image || '/avatar.svg'} className={className} alt="" />;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
export const formatDate = (value: string) => dateFormat.format(new Date(value));

export function ArticleMeta({ article, children }: { article: Article; children: ReactNode }) {
  const url = profileUrl(article.author.username);
  return (
    <div className="article-meta">
      <Link to={url} aria-label={`${article.author.username}'s profile`}><Avatar image={article.author.image} /></Link>
      <div className="info">
        <Link to={url} className="author">{article.author.username}</Link>
        <span className="date">{formatDate(article.createdAt)}</span>
      </div>
      {children}
    </div>
  );
}

export function TagList({ tags }: { tags: string[] }) {
  return <ul className="tag-list">{tags.map(tag => <li key={tag} className="tag-default tag-pill tag-outline">{tag}</li>)}</ul>;
}

export function FavoriteButton({ article, pending, onClick, compact }: {
  article: Article; pending: boolean; onClick: () => void; compact?: boolean;
}) {
  const action = article.favorited ? 'Unfavorite' : 'Favorite';
  return (
    <button
      type="button"
      className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}${compact ? ' pull-xs-right' : ''}`}
      aria-label={compact ? `${action} ${article.title} (${article.favoritesCount})` : undefined}
      disabled={pending}
      onClick={onClick}
    >
      <Icon name="heart" /> {compact ? article.favoritesCount : <>{action} Article <span className="counter">({article.favoritesCount})</span></>}
    </button>
  );
}

export function FollowButton({ profile, pending, onClick }: {
  profile: Profile; pending: boolean; onClick: () => void;
}) {
  return (
    <button type="button" className={`btn btn-sm action-btn ${profile.following ? 'btn-secondary' : 'btn-outline-secondary'}`} disabled={pending} onClick={onClick}>
      <Icon name="plus-round" /> {profile.following ? 'Unfollow' : 'Follow'} {profile.username}
    </button>
  );
}

export function LocalLink({ children, onClick, className, current }: {
  children: ReactNode;
  onClick: () => void;
  className: string;
  current?: 'page' | 'true';
}) {
  const location = useLocation();
  function activate(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    onClick();
  }
  return <a href={location.pathname} className={className} aria-current={current} onClick={activate}>{children}</a>;
}
