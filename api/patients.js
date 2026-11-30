
const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    const pid = q.patient_id || q.pat_id || q.id || q.patId;
    // YOUR table uses pat_id, NOT patient_id. Query pat_id first.
    // Also accept state/home_state: your table uses 'state'.
    let path = 'patients?select=*&order=created_at.desc';
    if (pid) path = `patients?pat_id=eq.${encodeURIComponent(pid)}&select=*`;
    const { status, data } = await supa(path);
    // Normalise for the app: app expects patient_id + home_state, so map pat_id->patient_id, state->home_state
    let out = data;
    if (Array.isArray(data)) {
      out = data.map(r => ({ ...r, patient_id: r.pat_id || r.patient_id, pat_id: r.pat_id || r.patient_id, home_state: r.home_state || r.state, state: r.state || r.home_state }));
    }
    return send(res, status, out);
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    // Map app fields -> YOUR table fields
    const row = {
      pat_id: body.pat_id || body.patient_id || ('PAT-' + Math.floor(100 + Math.random()*900)),
      full_name: body.full_name || body.name,
      phone: body.phone,
      state: body.home_state || body.state,
      home_state: body.home_state || body.state,
      home_address: body.home_address || body.address,
      medical_notes: body.medical_notes || '',
    };
    // Remove undefined
    Object.keys(row).forEach(k => row[k]===undefined && delete row[k]);
    const { status, data } = await supa('patients', { method:'POST', body: JSON.stringify(row) });
    return send(res, status, data);
  }
  if (req.method === 'PATCH') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const pid = body.pat_id || body.patient_id;
    if(!pid) return send(res,400,{error:'pat_id required'});
    const patch = { ...body }; delete patch.patient_id; delete patch.pat_id;
    if (patch.home_state && !patch.state) patch.state = patch.home_state;
    const { status, data } = await supa(`patients?pat_id=eq.${encodeURIComponent(pid)}`, { method:'PATCH', body: JSON.stringify(patch) });
    return send(res, status, data);
  }
  return send(res,405,{error:'Method not allowed'});
};
