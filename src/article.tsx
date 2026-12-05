import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api, type Article, type Comment } from './api';
import { useAuth } from './auth';
import {
  ArticleMeta, Avatar, Errors, FavoriteButton, FollowButton, Icon, TagList,
  editorUrl, formatDate, profileUrl, useAction, useAuthedAction, useResource, useTitle,
} from './ui';

function CommentCard({ comment, onDelete }: { comment: Comment; onDelete?: () => Promise<void> }) {
  const action = useAction();
  const url = profileUrl(comment.author.username);
  return (
    <div className="card">
      <div className="card-block"><p className="card-text">{comment.body}</p></div>
      <div className="card-footer">
        <Link to={url} aria-label={`${comment.author.username}'s profile`} className="comment-author"><Avatar image={comment.author.image} className="comment-author-img" /></Link>
        {' '}
        <Link to={url} className="comment-author">{comment.author.username}</Link>
        <span className="date-posted">{formatDate(comment.createdAt)}</span>
        {onDelete && <span className="mod-options">
          <button className="comment-delete" type="button" aria-label="Delete comment" disabled={action.pending} onClick={() => action.run(onDelete)}><Icon name="trash-a" /></button>
        </span>}
        <Errors messages={action.errors} />
      </div>
    </div>
  );
}

function Comments({ slug, initial }: { slug: string; initial: Comment[] }) {
  const { user } = useAuth();
  const [comments, setComments] = useState(initial);
  const [body, setBody] = useState('');
  const action = useAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action.run(async () => {
      const added = await api.addComment(slug, body);
      setComments(previous => [added, ...previous]);
      setBody('');
    });
  }
  return (
    <>
      {user ? (
        <>
          <Errors messages={action.errors} />
          <form className="card comment-form" onSubmit={submit}><fieldset disabled={action.pending}>
            <div className="card-block">
              <textarea className="form-control" placeholder="Write a comment..." aria-label="Write a comment" rows={3} value={body} onChange={event => setBody(event.target.value)} />
            </div>
            <div className="card-footer">
              <Avatar image={user.image} className="comment-author-img" />
              <button className="btn btn-sm btn-primary" type="submit">Post Comment</button>
            </div>
          </fieldset></form>
        </>
      ) : <div><Link to="/login">Sign in</Link> or <Link to="/register">sign up</Link> to add comments on this article.</div>}
      {comments.map(comment => (
        <CommentCard key={comment.id} comment={comment} onDelete={comment.author.username === user?.username ? async () => {
          await api.deleteComment(slug, comment.id);
          setComments(previous => previous.filter(item => item.id !== comment.id));
        } : undefined} />
      ))}
    </>
  );
}

function CommentThread({ slug }: { slug: string }) {
  const load = useCallback((signal: AbortSignal) => api.comments(slug, signal), [slug]);
  const result = useResource(load);
  if (!result) return <p>Loading comments...</p>;
  if (!result.data) return <Errors messages={result.errors} />;
  return <Comments slug={slug} initial={result.data} />;
}

function ArticleView({ initial }: { initial: Article }) {
  useTitle(initial.title);
  const [article, setArticle] = useState(initial);
  const { user } = useAuth();
  const navigate = useNavigate();
  const follow = useAuthedAction();
  const favorite = useAuthedAction();
  const remove = useAction();
  const owned = user?.username === article.author.username;
  const actionErrors = [...follow.errors, ...favorite.errors, ...remove.errors];
  let controls: ReactNode;
  if (owned) {
    controls = (
      <>
        <Link className="btn btn-sm btn-outline-secondary" to={editorUrl(article.slug)}><Icon name="edit" /> Edit Article</Link>{' '}
        <button className="btn btn-sm btn-outline-danger" type="button" disabled={remove.pending} onClick={() => remove.run(async () => {
          await api.deleteArticle(article.slug);
          navigate('/');
        })}><Icon name="trash-a" /> Delete Article</button>
      </>
    );
  } else {
    controls = (
      <>
        <FollowButton profile={article.author} pending={follow.pending} onClick={() => follow.run(async () => {
          const author = await api.follow(article.author);
          setArticle(previous => ({ ...previous, author }));
        })} />{' '}
        <FavoriteButton article={article} pending={favorite.pending} onClick={() => favorite.run(async () => {
          const { favorited, favoritesCount } = await api.favorite(article);
          setArticle(previous => ({ ...previous, favorited, favoritesCount }));
        })} />
      </>
    );
  }
  return (
    <div className="article-page">
      <div className="banner"><div className="container">
        <h1>{article.title}</h1>
        <ArticleMeta article={article}>{controls}</ArticleMeta>
      </div></div>
      <div className="container page">
        <div className="row article-content"><div className="col-xs-12">
          <div><Markdown skipHtml remarkPlugins={[remarkGfm]}>{article.body}</Markdown></div>
          <TagList tags={article.tagList} />
        </div></div>
        <hr />
        <div className="article-actions">
          <ArticleMeta article={article}>{controls}</ArticleMeta>
          <Errors messages={actionErrors} />
        </div>
        <div className="row"><div className="col-xs-12 col-md-8 offset-md-2">
          <CommentThread slug={article.slug} />
        </div></div>
      </div>
    </div>
  );
}

export function ArticlePage({ slug }: { slug: string }) {
  const load = useCallback((signal: AbortSignal) => api.article(slug, signal), [slug]);
  const result = useResource(load);
  if (!result) return null;
  if (!result.data) return <Navigate to="/" replace />;
  return <ArticleView key={slug} initial={result.data} />;
}
