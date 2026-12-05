import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, type Article, type ArticleInput, type User } from './api';
import { useAuth } from './auth';
import { Errors, Icon, articleUrl, profileUrl, useAction, useResource, useTitle } from './ui';

function FormPage({ page, wide, children }: { page: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`${page}-page`}>
      <div className="container page"><div className="row">
        <div className={wide ? 'col-md-10 offset-md-1 col-xs-12' : 'col-md-6 offset-md-3 col-xs-12'}>{children}</div>
      </div></div>
    </div>
  );
}

function Input({ label, value, onChange, type = 'text', large, autoComplete }: {
  label: string; value: string; onChange: (value: string) => void;
  type?: string; large?: boolean; autoComplete?: string;
}) {
  return <fieldset className="form-group">
    <input className={`form-control${large ? ' form-control-lg' : ''}`} type={type} placeholder={label} aria-label={label} value={value} onChange={event => onChange(event.target.value)} autoComplete={autoComplete} />
  </fieldset>;
}

function TextArea({ label, value, onChange, large }: {
  label: string; value: string; onChange: (value: string) => void; large?: boolean;
}) {
  return <fieldset className="form-group">
    <textarea className={`form-control${large ? ' form-control-lg' : ''}`} rows={8} placeholder={label} aria-label={label} value={value} onChange={event => onChange(event.target.value)} />
  </fieldset>;
}

export function AuthPage({ register }: { register: boolean }) {
  const title = register ? 'Sign up' : 'Sign in';
  useTitle(title);
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const action = useAction();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action.run(async () => {
      setUser(await api.authenticate(register, { email, password, ...(register ? { username } : {}) }));
      navigate('/');
    });
  }
  return (
    <FormPage page="auth">
      <h1 className="text-xs-center">{title}</h1>
      <p className="text-xs-center"><Link to={register ? '/login' : '/register'}>{register ? 'Have an account?' : 'Need an account?'}</Link></p>
      <Errors messages={action.errors} />
      <form onSubmit={submit}><fieldset disabled={action.pending}>
        {register && <Input label="Username" value={username} onChange={setUsername} autoComplete="username" large />}
        <Input label="Email" value={email} onChange={setEmail} type="email" autoComplete={register ? 'email' : 'username'} large />
        <Input label="Password" value={password} onChange={setPassword} type="password" autoComplete={register ? 'new-password' : 'current-password'} large />
        <button className="btn btn-lg btn-primary pull-xs-right" type="submit">{title}</button>
      </fieldset></form>
    </FormPage>
  );
}

export function SettingsPage({ initial }: { initial: User }) {
  useTitle('Settings');
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const action = useAction();
  const [image, setImage] = useState(initial.image ?? '');
  const [username, setUsername] = useState(initial.username);
  const [bio, setBio] = useState(initial.bio ?? '');
  const [email, setEmail] = useState(initial.email);
  const [password, setPassword] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action.run(async () => {
      const user = await api.updateUser({ image, username, bio, email, ...(password ? { password } : {}) });
      setUser(user);
      navigate(profileUrl(user.username));
    });
  }
  return (
    <FormPage page="settings">
      <h1 className="text-xs-center">Your Settings</h1>
      <Errors messages={action.errors} />
      <form onSubmit={submit}><fieldset disabled={action.pending}>
        <Input label="URL of profile picture" value={image} onChange={setImage} />
        <Input label="Username" value={username} onChange={setUsername} autoComplete="username" large />
        <TextArea label="Short bio about you" value={bio} onChange={setBio} large />
        <Input label="Email" value={email} onChange={setEmail} type="email" autoComplete="email" large />
        <Input label="New Password" value={password} onChange={setPassword} type="password" autoComplete="new-password" large />
        <button className="btn btn-lg btn-primary pull-xs-right" type="submit">Update Settings</button>
      </fieldset></form>
      <hr />
      <button type="button" className="btn btn-outline-danger" disabled={action.pending} onClick={() => {
        setUser(null);
        navigate('/', { replace: true });
      }}>Or click here to logout.</button>
    </FormPage>
  );
}

function EditorForm({ article }: { article?: Article }) {
  const navigate = useNavigate();
  const action = useAction();
  const [draft, setDraft] = useState<ArticleInput>(() => ({
    title: article?.title ?? '',
    description: article?.description ?? '',
    body: article?.body ?? '',
    tagList: article?.tagList ?? [],
  }));
  const [tag, setTag] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action.run(async () => {
      const saved = await api.saveArticle(draft, article?.slug);
      navigate(articleUrl(saved.slug));
    });
  }
  return (
    <FormPage page="editor" wide>
      <Errors messages={action.errors} />
      <form onSubmit={submit}><fieldset disabled={action.pending}>
        <Input label="Article Title" value={draft.title} onChange={title => setDraft({ ...draft, title })} large />
        <Input label="What's this article about?" value={draft.description} onChange={description => setDraft({ ...draft, description })} />
        <TextArea label="Write your article (in markdown)" value={draft.body} onChange={body => setDraft({ ...draft, body })} />
        <fieldset className="form-group">
          <input className="form-control" type="text" placeholder="Enter tags" aria-label="Enter tags" value={tag} onChange={event => setTag(event.target.value)} onKeyDown={event => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            const next = tag.trim();
            if (next && !draft.tagList.includes(next)) setDraft({ ...draft, tagList: [...draft.tagList, next] });
            setTag('');
          }} />
          <div className="tag-list">{draft.tagList.map(name => (
            <span key={name} className="tag-default tag-pill">
              <button className="tag-remove" type="button" aria-label={`Remove tag ${name}`} onClick={() => setDraft({ ...draft, tagList: draft.tagList.filter(item => item !== name) })}><Icon name="close-round" /></button> {name}
            </span>
          ))}</div>
        </fieldset>
        <button className="btn btn-lg pull-xs-right btn-primary" type="submit">Publish Article</button>
      </fieldset></form>
    </FormPage>
  );
}

function EditArticle({ slug, username }: { slug: string; username: string }) {
  const load = useCallback((signal: AbortSignal) => api.article(slug, signal), [slug]);
  const result = useResource(load);
  if (!result) return null;
  if (result.data?.author.username !== username) return <Navigate to="/" replace />;
  return <EditorForm key={slug} article={result.data} />;
}

export function EditorPage({ slug, username }: { slug?: string; username: string }) {
  useTitle('Editor');
  return slug ? <EditArticle slug={slug} username={username} /> : <EditorForm />;
}
