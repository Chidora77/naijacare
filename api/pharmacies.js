const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    // CRITICAL: real table is pharmacists, not pharmacies.
    // Must return subscription_* or the frontend cannot show expiry / block expired pharmacies.
    let path = 'pharmacists?select=*&order=created_at.desc';
    if (q.pharmacy_id) path = `pharmacists?pharmacy_id=eq.${encodeURIComponent(q.pharmacy_id)}&select=*`;
    const { status, data } = await supa(path);
    return send(res, status, data);
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const row = {
      pharmacy_id: body.pharmacy_id || ('PHARM-' + Math.floor(100+Math.random()*900)),
      pharmacy_name: body.pharmacy_name || body.name || '',
      pharmacist_name: body.pharmacist_name || '',
      phone: body.phone || '',
      state: body.state || body.home_state || '',
      home_state: body.home_state || body.state || '',
      pcn_number: body.pcn_number || body.pcn || '',
      subscription_status: body.subscription_status || 'Not set',
      subscription_plan: body.subscription_plan || null,
      subscription_expiry: body.subscription_expiry || null,
    };
    const { status, data } = await supa('pharmacists', { method: 'POST', body: JSON.stringify(row) });
    return send(res, status, data);
  }
  return send(res, 405, { error: 'Method not allowed' });
};
