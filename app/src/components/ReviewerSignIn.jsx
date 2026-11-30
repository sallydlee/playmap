import { useState } from 'react';
import { supabase } from '../lib/supabase.js';

// Sign-in button for the top bar. Signed out: "Sign in" opens a small email
// form. Signed in: the reviewer's email and "Sign out". shouldCreateUser:
// false means only people you invited in the Supabase dashboard can sign in.
export default function ReviewerSignIn({ user }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(null);

  if (!supabase) return null;

  if (user) {
    return (
      <div className="account">
        <span className="account-email">{user.email}</span>
        <button className="topbar-btn" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    );
  }

  async function sendLink(e) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
    });
    setMessage(error ? `Could not send the link: ${error.message}` : 'Check your email for a sign-in link.');
  }

  return (
    <div className="account">
      <button className="topbar-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        Sign in
      </button>
      {open && (
        <form className="signin-popover" onSubmit={sendLink}>
          <label htmlFor="reviewer-email">Reviewers: get a sign-in link by email</label>
          <input
            id="reviewer-email"
            type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <button className="btn" type="submit">Email me a link</button>
          {message && <p className="sub">{message}</p>}
        </form>
      )}
    </div>
  );
}