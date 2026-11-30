
const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    const did = q.doctor_id || q.id;
    let path = 'doctors?select=*&order=created_at.desc';
    if (did) path = `doctors?doctor_id=eq.${encodeURIComponent(did)}&select=*`;
    const { status, data } = await supa(path);
    let out = data;
    if (Array.isArray(data)) out = data.map(r => ({
      ...r,
      doctor_id: r.doctor_id,
      // Your table: state, nma_number. App expects home_state, nma, fee.
      home_state: r.home_state || r.state,
      state: r.state || r.home_state,
      nma: r.nma_number || r.nma,
      consultation_fee: r.consultation_fee ?? r.fee ?? 0,
    }));
    return send(res, status, out);
  }
  if (req.method === 'PATCH') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const { doctor_id, ...patch } = body;
    if(!doctor_id) return send(res,400,{error:'doctor_id required'});
    const { status, data } = await supa(`doctors?doctor_id=eq.${encodeURIComponent(doctor_id)}`, { method:'PATCH', body: JSON.stringify(patch) });
    return send(res, status, data);
  }
  return send(res,405,{error:'Method not allowed'});
};
