const required = ['VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY'];
const bad = /YOUR_PROJECT_REF|REPLACE_ME|dummy-project/i;
const missing = required.filter((key) => !process.env[key] || bad.test(process.env[key]));
if (missing.length) {
  console.error(`Missing or placeholder production variables: ${missing.join(', ')}`);
  process.exit(1);
}
const brokerMode = process.env.VITE_BROKER_MODE || 'paper';
if (!['demo','paper','live'].includes(brokerMode)) {
  console.error('VITE_BROKER_MODE must be demo, paper, or live.'); process.exit(1);
}
if (brokerMode === 'live' && process.env.VITE_ENABLE_LIVE_EXECUTION !== 'true') {
  console.error('Live broker mode requires explicit VITE_ENABLE_LIVE_EXECUTION=true.'); process.exit(1);
}
console.log('Production frontend environment preflight passed.');
