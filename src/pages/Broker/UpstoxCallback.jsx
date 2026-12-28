import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader";
import { completeUpstoxOAuth } from "../../services/upstox/upstoxAuth";

export default function UpstoxCallback() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("Completing Upstox authorization…");
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    const oauthError = params.get("error_description") || params.get("error");
    if (!code || !state) {
      setMessage(
        oauthError
          ? `Upstox authorization failed: ${oauthError}`
          : "No authorization code/state was found in the URL. Start the connection from the Broker page."
      );
      return undefined;
    }
    completeUpstoxOAuth({ code, state })
      .then(() => {
        if (!active) return;
        setMessage("Upstox connected successfully. Redirecting…");
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage({ type: "upstox-oauth-complete", ok: true }, window.location.origin);
          setTimeout(() => window.close(), 400);
          return;
        }
        setTimeout(() => navigate("/broker", { replace: true }), 500);
      })
      .catch((error) => {
        if (!active) return;
        const msg = error.message || "Unable to complete Upstox authorization.";
        setMessage(msg);
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage({ type: "upstox-oauth-complete", ok: false, error: msg }, window.location.origin);
        }
      });
    return () => { active = false; };
  }, [navigate]);
  return (
    <main>
      <PageHeader
        eyebrow="BROKER AUTHORIZATION"
        title="Upstox callback"
        description={message}
        actions={
          <button type="button" className="secondary" onClick={() => navigate("/broker")}>
            Back to Broker
          </button>
        }
      />
    </main>
  );
}
