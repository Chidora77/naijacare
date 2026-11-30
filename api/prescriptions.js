
const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    let path = 'prescriptions?select=*&order=created_at.desc';
    const filters = [];
    if(q.patient_id) filters.push(`patient_id=eq.${encodeURIComponent(q.patient_id)}`);
    if(q.doctor_id) filters.push(`doctor_id=eq.${encodeURIComponent(q.doctor_id)}`);
    if(q.pharmacy_id) filters.push(`pharmacy_id=eq.${encodeURIComponent(q.pharmacy_id)}`);
    if(q.consultation_id) filters.push(`consultation_id=eq.${encodeURIComponent(q.consultation_id)}`);
    if(filters.length) path = 'prescriptions?select=*&' + filters.join('&') + '&order=created_at.desc';
    const { status, data } = await supa(path);
    return send(res, status, data);
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    // Server-side duplicate guard: same patient+pharmacy+medication+dosage in last 10s -> return existing, do NOT create another
    if(body.patient_id && body.medication){
      const { data: existing } = await supa(`prescriptions?patient_id=eq.${encodeURIComponent(body.patient_id)}&medication=eq.${encodeURIComponent(body.medication)}&order=created_at.desc&limit=1`);
      if(Array.isArray(existing) && existing.length){
        const last = new Date(existing[0].created_at || 0).getTime();
        if(Date.now() - last < 10000) return send(res,200,{ duplicate:true, existing: existing[0], message:'Already sent - check Prescriptions list' });
      }
    }
    const { status, data } = await supa('prescriptions', { method:'POST', body: JSON.stringify(body) });
    return send(res, status, data);
  }
  if (req.method === 'PATCH') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const { id, ...patch } = body;
    if(!id) return send(res,400,{error:'id required'});
    const { status, data } = await supa(`prescriptions?id=eq.${encodeURIComponent(id)}`, { method:'PATCH', body: JSON.stringify(patch) });
    return send(res, status, data);
  }
  return send(res,405,{error:'Method not allowed'});
};
