import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../features/auth/hooks/useAuth";
import GlassCard from "../../components/ui/glass/GlassCard";

export default function Login() {
  const { signIn, configured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!configured) throw new Error("Supabase is not configured. Update .env.local first.");
      await signIn(form);
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <GlassCard>
        <div className="auth-card">
          <p className="eyebrow">Market Intelligence</p>
          <h1>Welcome back</h1>
          <p className="muted">Sign in to continue to your trading workspace.</p>
          {!configured && <p className="auth-demo-note">Demo configuration detected. Add your Supabase credentials to enable authentication.</p>}
          <form onSubmit={handleSubmit} className="auth-form">
            <label>Email<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label>Password<input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
            {error && <p className="auth-error">{error}</p>}
            <button type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </form>
          <p className="auth-footer">Need an account? <Link to="/signup">Create one</Link></p>
        </div>
      </GlassCard>
    </main>
  );
}
