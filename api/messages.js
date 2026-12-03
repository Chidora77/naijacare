const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    const userId = q.user_id, peerId = q.peer_id;
    if (!userId) return send(res, 400, { error: 'user_id required' });
    // Supabase REST has no simple OR across two columns, so fetch both directions and merge.
    const a = await supa(`messages?sender_id=eq.${encodeURIComponent(userId)}&receiver_id=eq.${encodeURIComponent(peerId||'')}&select=*&order=created_at.asc`);
    const b = peerId ? await supa(`messages?sender_id=eq.${encodeURIComponent(peerId)}&receiver_id=eq.${encodeURIComponent(userId)}&select=*&order=created_at.asc`) : { data: [] };
    const all = [].concat(a.data||[]).concat(b.data||[]);
    all.sort((x,y)=> String(x.created_at||'').localeCompare(String(y.created_at||'')));
    return send(res, 200, all);
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    if (!body.sender_id || !body.receiver_id || !body.body) return send(res, 400, { error: 'sender_id, receiver_id and body required' });
    const row = { sender_id: body.sender_id, sender_name: body.sender_name||body.sender_id, sender_role: body.sender_role||'', receiver_id: body.receiver_id, body: body.body };
    const { status, data } = await supa('messages', { method: 'POST', body: JSON.stringify(row) });
    return send(res, status, data);
  }
  return send(res, 405, { error: 'Method not allowed' });
};
