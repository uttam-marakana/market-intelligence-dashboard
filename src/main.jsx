import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import "./styles/tokens.css";
import "./styles/themes.css";
import "./styles/globals.css";
import "./styles/app.css";
import "./styles/components/layout.css";
import "./styles/components/markets.css";
import "./styles/components/alerts.css";
import "./styles/components/analyzer.css";
import "./styles/components/journal.css";
import "./styles/components/analytics.css";
import "./styles/components/settings.css";
import "./styles/components/auth.css";

import "./styles/components/broker.css";
import "./styles/components/backtest.css";
import "./styles/components/portfolio.css";
import "./styles/components/copilot.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><App /></React.StrictMode>
);

