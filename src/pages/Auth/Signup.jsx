import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import GlassCard from "../../components/ui/glass/GlassCard";
import { useAuth } from "../../features/auth/hooks/useAuth";

export default function Signup() {
  const { signUp, configured } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      if (!configured) throw new Error("Supabase is not configured. Update .env.local first.");
      const data = await signUp(form);
      if (data.session) navigate("/", { replace: true });
      else setMessage("Account created. Check your email to confirm your account before signing in.");
    } catch (err) {
      setError(err.message || "Unable to create the account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <GlassCard>
        <div className="auth-card">
          <p className="eyebrow">Market Intelligence</p>
          <h1>Create workspace</h1>
          <p className="muted">Your profile and settings will be created automatically.</p>
          <form onSubmit={handleSubmit} className="auth-form">
            <label>Full name<input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
            <label>Email<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label>Password<input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
            {message && <p className="auth-success">{message}</p>}
            {error && <p className="auth-error">{error}</p>}
            <button type="submit" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
          </form>
          <p className="auth-footer">Already have an account? <Link to="/login">Sign in</Link></p>
        </div>
      </GlassCard>
    </main>
  );
}
