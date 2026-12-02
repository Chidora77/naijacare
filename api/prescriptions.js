const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    const filters = [];
    if (q.patient_id) filters.push(`patient_id=eq.${encodeURIComponent(q.patient_id)}`);
    if (q.doctor_id) filters.push(`doctor_id=eq.${encodeURIComponent(q.doctor_id)}`);
    if (q.pharmacy_id) filters.push(`pharmacy_id=eq.${encodeURIComponent(q.pharmacy_id)}`);
    const path = 'prescriptions?' + (filters.length ? filters.join('&') + '&' : '') + 'select=*&order=created_at.desc';
    const { status, data } = await supa(path);
    return send(res, status, data);
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    if (!body.patient_id || !body.medication) return send(res, 400, { error: 'patient_id and medication required' });
    // Duplicate guard: same patient + medication + dosage already Sent/Ready -> do NOT insert again
    try{
      const check = await supa(`prescriptions?patient_id=eq.${encodeURIComponent(body.patient_id)}&medication=eq.${encodeURIComponent(body.medication)}&select=*`);
      if (Array.isArray(check.data)) {
        const dup = check.data.find(x => (x.status==='Sent'||x.status==='Ready for pickup') && String(x.dosage||'')===String(body.dosage||''));
        if (dup) return send(res, 200, { duplicate: true, existing: dup, message: 'Already sent - not duplicated' });
      }
    }catch(e){}
    // CRITICAL: prescriptions table key is prescription_id (NOT NULL, no default) and has NO 'mode' column.
    // So we MUST generate prescription_id and MUST NOT send mode.
    const row = {
      prescription_id: body.prescription_id || ('RX-' + Date.now() + '-' + Math.floor(Math.random()*1000)),
      patient_id: body.patient_id,
      doctor_id: body.doctor_id || null,
      pharmacy_id: body.pharmacy_id || null,
      medication: body.medication,
      dosage: body.dosage || '',
      status: body.status || 'Sent',
    };
    const { status, data } = await supa('prescriptions', { method: 'POST', body: JSON.stringify(row) });
    return send(res, status, data);
  }
  if (req.method === 'PATCH') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const id = req.query.id || body.prescription_id || body.id;
    if (!id) return send(res, 400, { error: 'prescription_id required' });
    const patch = {};
    if (body.status) patch.status = body.status;
    // Never send mode - column does not exist.
    const { status, data } = await supa(`prescriptions?prescription_id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
    return send(res, status, data);
  }
  return send(res, 405, { error: 'Method not allowed' });
};
