
const { supa, send, cors } = require('./_supa');
module.exports = async (req, res) => {
  if (cors(req,res)) return;
  if (req.method === 'GET') {
    const q = req.query || {};
    let path = 'messages?select=*&order=created_at.asc&limit=200';
    if(q.consultation_id) path = `messages?consultation_id=eq.${encodeURIComponent(q.consultation_id)}&select=*&order=created_at.asc`;
    const { status, data } = await supa(path);
    return send(res, status, data);
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body||'{}') : (req.body||{});
    const { status, data } = await supa('messages', { method:'POST', body: JSON.stringify(body) });
    return send(res, status, data);
  }
  return send(res,405,{error:'Method not allowed'});
};
