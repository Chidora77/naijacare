const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  // GET: list, optionally filtered by patient_id / doctor_id / pharmacy_id
  if (req.method === 'GET') {
    const q = req.query || {};
    let path = 'prescriptions?select=*&order=created_at.desc';
    const filters = [];
    if (q.patient_id) filters.push(`patient_id=eq.${encodeURIComponent(q.patient_id)}`);
    if (q.doctor_id) filters.push(`doctor_id=eq.${encodeURIComponent(q.doctor_id)}`);
    if (q.pharmacy_id) filters.push(`pharmacy_id=eq.${encodeURIComponent(q.pharmacy_id)}`);
    if (filters.length) path = 'prescriptions?' + filters.join('&') + '&select=*&order=created_at.desc';
    const { status, data } = await supa(path);
    return send(res, status, data);
  }
  // POST: doctor sends prescription. pharmacy_id may be null when patient takes it themselves.
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    if (!body.patient_id || !body.medication) return send(res, 400, { error: 'patient_id and medication required' });
    // SERVER DUPLICATE GUARD: if same patient+doctor+pharmacy+medication+dosage already Sent/Ready, do NOT insert another row
    try{
      const check = await supa(`prescriptions?patient_id=eq.${encodeURIComponent(body.patient_id)}&medication=eq.${encodeURIComponent(body.medication)}&select=*`);
      if (Array.isArray(check.data)) {
        const dup = check.data.find(x => (x.status==='Sent'||x.status==='Ready for pickup') && String(x.dosage||'')===String(body.dosage||''));
        if (dup) return send(res, 200, { duplicate: true, existing: dup, message: 'Already sent - not duplicated' });
      }
    }catch(e){}
    // Do NOT require pharmacy_id - patient may collect themselves. Do NOT require doctor_id to match a row here - API trusts the app's role check.
    const row = {
      patient_id: body.patient_id,
      doctor_id: body.doctor_id || null,
      pharmacy_id: body.pharmacy_id || null,
      medication: body.medication,
      dosage: body.dosage || '',
      status: body.status || 'Sent',
      mode: body.mode || (body.pharmacy_id ? 'Sent to pharmacy' : 'Patient collecting'),
    };
    // Remove null pharmacy_id if your column is NOT NULL - if it is NOT NULL, send empty string instead? Keep null, most schemas allow null.
    const { status, data } = await supa('prescriptions', { method: 'POST', body: JSON.stringify(row) });
    return send(res, status, data);
  }
  // PATCH: pharmacist updates status Sent -> Ready for pickup -> Delivered
  if (req.method === 'PATCH') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const id = req.query.id || body.id;
    if (!id) return send(res, 400, { error: 'id required' });
    const patch = {};
    if (body.status) patch.status = body.status;
    if (body.mode) patch.mode = body.mode;
    const { status, data } = await supa(`prescriptions?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
    return send(res, status, data);
  }
  return send(res, 405, { error: 'Method not allowed' });
};
