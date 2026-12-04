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
    delete body.mode; delete body.rxMode; if (!body.patient_id || !body.medication) return send(res, 400, { error: 'patient_id and medication required' });

    // SERVER GUARD: expired pharmacy must NEVER receive a prescription - even from an old cached app.
    // Look up the pharmacy in pharmacists (real table name) and reject if expired.
    if (body.pharmacy_id && body.pharmacy_id !== 'SELF') {
      try{
        const ph = await supa(`pharmacists?pharmacy_id=eq.${encodeURIComponent(body.pharmacy_id)}&select=pharmacy_name,subscription_status,subscription_expiry`);
        const row = Array.isArray(ph.data) ? ph.data[0] : null;
        if (row) {
          const today = new Date().toISOString().slice(0,10);
          const ex = row.subscription_expiry ? String(row.subscription_expiry).slice(0,10) : '';
          const expired = (ex && ex < today) || String(row.subscription_status||'').toLowerCase().trim() === 'expired';
          if (expired) return send(res, 403, { error: 'Pharmacy subscription expired - cannot receive prescriptions', pharmacy: row.pharmacy_name || body.pharmacy_id });
        }
      }catch(e){}
    }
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
    // prescriptions table also has patient_name NOT NULL (and may have doctor_name/pharmacy_name NOT NULL).
    // Never send null for those - fall back to IDs / 'Patient collecting' so the row saves.
    let patientName = body.patient_name || body.patient_id;
    let doctorName = body.doctor_name || body.doctor_id || '';
    let pharmacyName = body.pharmacy_name || body.pharmacy_id || 'Patient collecting';
    // If names were not sent by the app, try to look them up from Supabase so the row has real names, not just IDs.
    try{
      if (!body.patient_name) {
        const pr = await supa(`patients?pat_id=eq.${encodeURIComponent(body.patient_id)}&select=full_name,name`);
        if (Array.isArray(pr.data) && pr.data[0]) patientName = pr.data[0].full_name || pr.data[0].name || patientName;
      }
    }catch(e){}
    try{
      if (!body.doctor_name && body.doctor_id) {
        const dr = await supa(`doctors?doctor_id=eq.${encodeURIComponent(body.doctor_id)}&select=full_name,name`);
        if (Array.isArray(dr.data) && dr.data[0]) doctorName = dr.data[0].full_name || dr.data[0].name || doctorName;
      }
    }catch(e){}
    try{
      if (!body.pharmacy_name && body.pharmacy_id) {
        const ph = await supa(`pharmacists?pharmacy_id=eq.${encodeURIComponent(body.pharmacy_id)}&select=pharmacy_name,name`);
        if (Array.isArray(ph.data) && ph.data[0]) pharmacyName = ph.data[0].pharmacy_name || ph.data[0].name || pharmacyName;
      }
    }catch(e){}
    const row = {
      prescription_id: body.prescription_id || ('RX-' + Date.now() + '-' + Math.floor(Math.random()*1000)),
      patient_id: body.patient_id,
      patient_name: patientName,
      doctor_id: body.doctor_id || null,
      doctor_name: doctorName,
      pharmacy_id: body.pharmacy_id || 'SELF', // prescriptions.pharmacy_id is NOT NULL - 'SELF' means patient collects it themselves, not a real pharmacy
      pharmacy_name: pharmacyName || 'Patient collecting',
      medication: body.medication,
      items: body.items || (body.medication + ' - ' + (body.dosage||'')), // prescriptions.items is NOT NULL - always send it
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
    // FIX: id may be prescription_id (RX-...) or numeric id - try prescription_id first, then id column.
    let { status, data } = await supa(`prescriptions?prescription_id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
    if (!Array.isArray(data) || data.length===0) {
      const r2 = await supa(`prescriptions?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
      if (Array.isArray(r2.data) && r2.data.length) { status=r2.status; data=r2.data; }
    }
    return send(res, status, data);
  }
  return send(res, 405, { error: 'Method not allowed' });
};
