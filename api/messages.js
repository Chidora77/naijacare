const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    const userId = q.user_id, peerId = q.peer_id;
    if (!userId) return send(res, 400, { error: 'user_id required' });
    // Inbox mode (no peer_id): all messages I sent OR received - for the notification banner
    if (!peerId) {
      const s = await supa(`messages?sender_id=eq.${encodeURIComponent(userId)}&select=*&order=created_at.asc`);
      const r = await supa(`messages?receiver_id=eq.${encodeURIComponent(userId)}&select=*&order=created_at.asc`);
      const all = [].concat(s.data||[]).concat(r.data||[]);
      all.sort((x,y)=> String(x.created_at||'').localeCompare(String(y.created_at||'')));
      return send(res, 200, all);
    }
    const a = await supa(`messages?sender_id=eq.${encodeURIComponent(userId)}&receiver_id=eq.${encodeURIComponent(peerId)}&select=*&order=created_at.asc`);
    const b = await supa(`messages?sender_id=eq.${encodeURIComponent(peerId)}&receiver_id=eq.${encodeURIComponent(userId)}&select=*&order=created_at.asc`);
    if (a.status && a.status >= 400) return send(res, a.status, { error: 'Supabase GET failed', detail: a.data });
    const all = [].concat(a.data||[]).concat(b.data||[]);
    all.sort((x,y)=> String(x.created_at||'').localeCompare(String(y.created_at||'')));
    return send(res, 200, all);
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    if (!body.sender_id || !body.receiver_id || !body.body) return send(res, 400, { error: 'Missing field', detail: { sender_id: !!body.sender_id, receiver_id: !!body.receiver_id, body: !!body.body } });
    // Old messages tables require consultation_id NOT NULL - derive it from the pair so we never send null
    var consultation_id = body.consultation_id || [String(body.sender_id), String(body.receiver_id)].sort().join('_');
    const row = { sender_id: body.sender_id, sender_name: body.sender_name||body.sender_id, sender_role: body.sender_role||'', receiver_id: body.receiver_id, body: body.body, consultation_id: consultation_id };
    const { status, data } = await supa('messages', { method: 'POST', body: JSON.stringify(row) });
    if (status >= 400) return send(res, status, { error: 'Supabase save failed - did you run fix_messages_table.sql? Did you choose Run without RLS?', detail: data });
    return send(res, status, data);
  }
  return send(res, 405, { error: 'Method not allowed' });
};
