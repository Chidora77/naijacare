const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    const filters = [];
    if (q.patient_id) filters.push(`patient_id=eq.${encodeURIComponent(q.patient_id)}`);
    if (q.from_doctor_id) filters.push(`from_doctor_id=eq.${encodeURIComponent(q.from_doctor_id)}`);
    if (q.to_doctor_id) filters.push(`to_doctor_id=eq.${encodeURIComponent(q.to_doctor_id)}`);
    if (q.to_pharmacy_id) filters.push(`to_pharmacy_id=eq.${encodeURIComponent(q.to_pharmacy_id)}`);
    // If no filter, return all (app filters by role) - keep for admin/debug
    const path = 'referrals?' + (filters.length ? filters.join('&') + '&' : '') + 'select=*&order=created_at.desc';
    const { status, data } = await supa(path);
    return send(res, status, data);
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    if (!body.patient_id || !body.reason) return send(res, 400, { error: 'patient_id and reason required' });
    const row = {
      referral_id: body.referral_id || ('REF-' + Date.now() + '-' + Math.floor(Math.random()*1000)),
      patient_id: body.patient_id,
      patient_name: body.patient_name || body.patient_id,
      from_doctor_id: body.from_doctor_id || null,
      from_doctor_name: body.from_doctor_name || body.from_doctor_id || '',
      to_doctor_id: body.to_doctor_id || null,
      to_pharmacy_id: body.to_pharmacy_id || null,
      to_name: body.to_name || body.to_doctor_id || body.to_pharmacy_id || '',
      reason: body.reason,
      status: body.status || 'Sent',
    };
    const { status, data } = await supa('referrals', { method: 'POST', body: JSON.stringify(row) });
    return send(res, status, data);
  }
  if (req.method === 'PATCH') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const id = req.query.id || body.referral_id || body.id;
    if (!id) return send(res, 400, { error: 'referral_id required' });
    const patch = {}; if (body.status) patch.status = body.status;
    const { status, data } = await supa(`referrals?referral_id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
    return send(res, status, data);
  }
  return send(res, 405, { error: 'Method not allowed' });
};
