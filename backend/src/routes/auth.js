import express from 'express';

const router = express.Router();

router.post('/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '').trim();

  if (username === 'admin' && password === '123456') {
    return res.json({ success: true, token: 'demo-auth-token', username: 'admin' });
  }

  return res.status(401).json({ success: false, message: '账号密码错误' });
});

export default router;
