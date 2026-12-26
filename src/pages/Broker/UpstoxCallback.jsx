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
    if (!code || !state) { setMessage("Upstox did not return a valid authorization response."); return undefined; }
    completeUpstoxOAuth({ code, state })
      .then(() => { if (!active) return; setMessage("Upstox connected successfully. Redirecting…"); setTimeout(() => navigate("/broker", { replace: true }), 500); })
      .catch((error) => { if (active) setMessage(error.message || "Unable to complete Upstox authorization."); });
    return () => { active = false; };
  }, [navigate]);
  return <main><PageHeader eyebrow="BROKER AUTHORIZATION" title="Upstox callback" description={message} /></main>;
}
