
// Shared Supabase helper for NaijaCare /api
const SUPABASE_URL = process.env.SUPABASE_URL || "https://yqgwnqdcupcidhyzjbpv.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY || "sb_publishable_6ekUT4oRcOhWZ76LrhorXg_l5ukxLnc";
function headers(){ return { "apikey": SUPABASE_KEY, "Authorization": "Bearer "+SUPABASE_KEY, "Content-Type": "application/json", "Prefer": "return=representation" }; }
async function supa(path, opts={}){
  const res = await fetch(SUPABASE_URL + "/rest/v1/" + path, { ...opts, headers: headers() });
  const text = await res.text();
  let data; try{ data = JSON.parse(text); }catch{ data = text; }
  return { status: res.status, data };
}
function send(res, status, data){ res.status(status).setHeader("Content-Type","application/json"); res.setHeader("Access-Control-Allow-Origin","*"); res.end(JSON.stringify(data)); }
function cors(req,res){ if(req.method==="OPTIONS"){ res.status(200).setHeader("Access-Control-Allow-Origin","*").setHeader("Access-Control-Allow-Methods","GET,POST,PATCH,OPTIONS").setHeader("Access-Control-Allow-Headers","Content-Type").end(); return true; } return false; }
module.exports = { supa, send, cors, headers };
