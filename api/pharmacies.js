
const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  // YOUR Supabase table is called 'pharmacists' (not 'pharmacies') - query that table.
  if (req.method === 'GET') {
    const q = req.query || {};
    const pid = q.pharmacy_id || q.pharmacist_id || q.id;
    let path = 'pharmacists?select=*&order=created_at.desc';
    if (pid) path = `pharmacists?pharmacy_id=eq.${encodeURIComponent(pid)}&select=*`;
    const { status, data } = await supa(path);
    let out = data;
    if (Array.isArray(data)) out = data.map(r => ({
      ...r,
      pharmacy_id: r.pharmacy_id,
      pharmacy_name: r.pharmacy_name || r.name || r.business_name,
      pharmacist_name: r.pharmacist_name,
      pcn: r.pcn_number || r.pcn,
      pcn_number: r.pcn_number || r.pcn,
      home_state: r.home_state || r.state,
      state: r.state || r.home_state,
    }));
    return send(res, status, out);
  }
  if (req.method === 'PATCH') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const { pharmacy_id, ...patch } = body;
    if(!pharmacy_id) return send(res,400,{error:'pharmacy_id required'});
    const { status, data } = await supa(`pharmacists?pharmacy_id=eq.${encodeURIComponent(pharmacy_id)}`, { method:'PATCH', body: JSON.stringify(patch) });
    return send(res, status, data);
  }
  return send(res,405,{error:'Method not allowed'});
};
