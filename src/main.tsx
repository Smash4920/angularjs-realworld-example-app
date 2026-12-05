import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { ArticlePage } from './article';
import { AuthProvider, useAuth } from './auth';
import { HomePage, ProfilePage } from './feeds';
import { AuthPage, EditorPage, SettingsPage } from './forms';
import { Avatar, Icon, profileUrl } from './ui';
import '@fontsource/titillium-web/700.css';
import '@fontsource/source-serif-pro/400.css';
import '@fontsource/source-serif-pro/700.css';
import '@fontsource/source-sans-pro/300.css';
import '@fontsource/source-sans-pro/400.css';
import '@fontsource/source-sans-pro/600.css';
import '@fontsource/source-sans-pro/700.css';
import '@fontsource/source-sans-pro/300-italic.css';
import '@fontsource/source-sans-pro/400-italic.css';
import '@fontsource/source-sans-pro/600-italic.css';
import '@fontsource/source-sans-pro/700-italic.css';
import 'ionicons/css/ionicons.min.css';
import './conduit-theme.css';
import './styles.css';

function Header() {
  const { user } = useAuth();
  return (
    <nav className="navbar navbar-light" aria-label="Main">
      <div className="container">
        <Link className="navbar-brand" to="/">conduit</Link>
        <ul className="nav navbar-nav pull-xs-right">
          <li className="nav-item"><NavLink className="nav-link" to="/" end>Home</NavLink></li>
          {user ? (
            <>
              <li className="nav-item"><NavLink className="nav-link" to="/editor"><Icon name="compose" /> New Article</NavLink></li>
              <li className="nav-item"><NavLink className="nav-link" to="/settings"><Icon name="gear-a" /> Settings</NavLink></li>
              <li className="nav-item"><NavLink className="nav-link" to={profileUrl(user.username)}>
                <Avatar image={user.image} className="user-pic" /> {user.username}
              </NavLink></li>
            </>
          ) : (
            <>
              <li className="nav-item"><NavLink className="nav-link" to="/login">Sign in</NavLink></li>
              <li className="nav-item"><NavLink className="nav-link" to="/register">Sign up</NavLink></li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}

function Footer() {
  return (
    <footer><div className="container">
      <Link className="logo-font" to="/">conduit</Link>{' '}
      <span className="attribution">
        &copy; {new Date().getFullYear()}. An interactive learning project from <a href="https://thinkster.io">Thinkster</a>. Code licensed under MIT.
      </span>
    </div></footer>
  );
}

function EditorRoute() {
  const { slug } = useParams();
  const { user } = useAuth();
  return user ? <EditorPage slug={slug} username={user.username} /> : <Navigate to="/" replace />;
}

function ArticleRoute() {
  const { slug } = useParams();
  return slug ? <ArticlePage slug={slug} /> : <Navigate to="/" replace />;
}

function ProfileRoute({ favorites }: { favorites: boolean }) {
  const { handle } = useParams();
  return handle?.startsWith('@') && handle.length > 1
    ? <ProfilePage username={handle.slice(1)} favorites={favorites} />
    : <Navigate to="/" replace />;
}

function App() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return (
    <>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<HomePage key={user?.username ?? 'guest'} />} />
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage key="login" register={false} />} />
          <Route path="/register" element={user ? <Navigate to="/" replace /> : <AuthPage key="register" register />} />
          <Route path="/settings" element={user ? <SettingsPage initial={user} /> : <Navigate to="/" replace />} />
          <Route path="/editor/:slug?" element={<EditorRoute />} />
          <Route path="/article/:slug" element={<ArticleRoute />} />
          <Route path="/:handle" element={<ProfileRoute favorites={false} />} />
          <Route path="/:handle/favorites" element={<ProfileRoute favorites />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}

// Accept bookmarks from the hash-based AngularJS router without retaining two routers.
const legacyPath = window.location.hash.match(/^#!?(\/(?!\/)[^\\]*)$/)?.[1];
if (legacyPath) window.history.replaceState(null, '', legacyPath);

createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter></StrictMode>,
);
