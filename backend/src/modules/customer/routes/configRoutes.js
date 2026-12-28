import express from 'express';

const router = express.Router();

router.get('/paypal', (req, res) => {
    res.send(process.env.PAYPAL_CLIENT_ID || process.env.CLIENT_ID || 'sb');
});

export default router;
