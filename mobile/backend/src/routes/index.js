const { Router } = require('express');

const router = Router();

// ─── Example Routes ───────────────────────────────────────────────────────────
// Add your feature routers here, e.g.:
// const userRoutes = require('./users');
// router.use('/users', userRoutes);

router.get('/', (req, res) => {
  res.json({ message: 'HopOn API v1.0', status: 'running' });
});

module.exports = router;
