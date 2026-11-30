
const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method !== 'POST') return send(res,405,{error:'Use POST'});
  const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
  const { pharmacy_id, plan } = body;
  if(!pharmacy_id || !plan) return send(res,400,{error:'pharmacy_id and plan required'});
  // Plans: monthly ₦10,000, quarterly ₦25,000, yearly ₦90,000 - trust Supabase values, expiry calculated here
  const days = plan==='monthly'?30 : plan==='quarterly'?90 : plan==='yearly'?365 : 30;
  const expiry = new Date(Date.now() + days*24*60*60*1000).toISOString();
  const { status, data } = await supa(`pharmacies?pharmacy_id=eq.${encodeURIComponent(pharmacy_id)}`, { method:'PATCH', body: JSON.stringify({ subscription_status:'active', subscription_plan:plan, subscription_expiry: expiry }) });
  return send(res, status, { ok:true, subscription_expiry: expiry, data });
};
