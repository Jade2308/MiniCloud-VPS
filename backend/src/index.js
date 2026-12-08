const http = require('http');
const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { initFirebase } = require('./middleware/auth');
const { seedPlans } = require('./seed/defaultPlans');
const { startMeteringJob } = require('./jobs/metering');
const { startResourceGuardJob } = require('./jobs/resourceGuard');
const { attachWebSockets } = require('./ws');

const healthRoutes = require('./routes/health');
const plansRoutes = require('./routes/plans');
const walletRoutes = require('./routes/wallet');
const vpsRoutes = require('./routes/vps');
const adminRoutes = require('./routes/admin');

async function bootstrap() {
  const app = express();
  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (req, res) => {
    res.json({ name: 'Cloud VPS Gateway API', status: 'running' });
  });
  app.use('/api/health', healthRoutes);
  app.use('/api/plans', plansRoutes);
  app.use('/api/wallet', walletRoutes);
  app.use('/api/vps', vpsRoutes);
  app.use('/api/admin', adminRoutes);

  const server = http.createServer(app);
  attachWebSockets(server);

  initFirebase();
  const dbOk = await connectDB();
  if (dbOk) {
    await seedPlans();
  }

  startMeteringJob();
  startResourceGuardJob();

  server.listen(env.port, '127.0.0.1', () => {
    console.log(`[Server] Listening on http://127.0.0.1:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Fatal]', err);
  process.exit(1);
});
