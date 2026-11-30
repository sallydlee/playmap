import { useState } from 'react';
import { supabase } from '../lib/supabase.js';

// Sign-in button for the top bar. Signed out: "Sign in" opens a small email
// and password form, which can switch to "Create account" so anyone can
// become a reviewer. Signed in: the reviewer's email and "Sign out".
export default function ReviewerSignIn({ user }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('signin'); // 'signin' or 'signup'
  const isSignup = mode === 'signup';

  if (!supabase) return null;

  if (user) {
    return (
      <div className="account">
        <span className="account-email">{user.email}</span>
        <button className="topbar-btn" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    );
  }

  // On success, onAuthStateChange in App.jsx sets the user, and this form
  // is replaced by "Sign out".
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const { data, error } = isSignup
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setMessage(`Could not ${isSignup ? 'create the account' : 'sign in'}: ${error.message}`);
    } else if (!data.session) {
      // Sign-up worked, but "Confirm email" is on in Supabase.
      setMessage('Check your email to confirm your account, then sign in.');
      setMode('signin');
    } else {
      setPassword('');
      setOpen(false);
    }
  }

  function switchMode() {
    setMode(isSignup ? 'signin' : 'signup');
    setMessage(null);
  }

  return (
    <div className="account">
      <button className="topbar-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        Sign in
      </button>
      {open && (
        <form className="signin-popover" onSubmit={submit}>
          <label htmlFor="reviewer-email">Email</label>
          <input
            id="reviewer-email"
            type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
          />
          <label htmlFor="reviewer-password">Password</label>
          <input
            id="reviewer-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
          />
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'One moment…' : isSignup ? 'Create account' : 'Sign in'}
          </button>
          {message && <p className="sub">{message}</p>}
          <button type="button" className="link" onClick={switchMode}>
            {isSignup ? 'Already have an account? Sign in' : 'New here? Create an account'}
          </button>
        </form>
      )}
    </div>
  );
}