// Market alert edge-function boundary.
// Intentionally not connected in UI-only milestone.
export default async function handler() {
  return new Response(JSON.stringify({ok:false,message:"Backend not connected yet."}),{headers:{"content-type":"application/json"}});
}