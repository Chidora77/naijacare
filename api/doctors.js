
const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    // Return all doctors - frontend filters by state. No hardcoded data.
    const { status, data } = await supa('doctors?select=*&order=created_at.desc');
    return send(res, status, Array.isArray(data) ? data : data);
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
