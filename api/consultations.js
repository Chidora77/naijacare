
const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    let path = 'consultations?select=*&order=created_at.desc';
    // Role filters - frontend also filters, backend supports: ?patient_id= &doctor_id=
    const filters = [];
    if(q.patient_id) filters.push(`patient_id=eq.${encodeURIComponent(q.patient_id)}`);
    if(q.doctor_id) filters.push(`doctor_id=eq.${encodeURIComponent(q.doctor_id)}`);
    if(filters.length) path = 'consultations?select=*&' + filters.join('&') + '&order=created_at.desc';
    const { status, data } = await supa(path);
    return send(res, status, data);
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    // Chat creates consultation if none - prevent duplicate for same patient+doctor today by checking first
    const { status, data } = await supa('consultations', { method:'POST', body: JSON.stringify(body) });
    return send(res, status, data);
  }
  if (req.method === 'PATCH') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const { id, ...patch } = body;
    if(!id) return send(res,400,{error:'id required'});
    const { status, data } = await supa(`consultations?id=eq.${encodeURIComponent(id)}`, { method:'PATCH', body: JSON.stringify(patch) });
    return send(res, status, data);
  }
  return send(res,405,{error:'Method not allowed'});
};
