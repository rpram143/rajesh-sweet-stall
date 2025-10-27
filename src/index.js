import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pingPools } from './db.js';
import sweetsRoutes from './routes/sweets.js';
import authRoutes from './routes/auth.js';
import ordersRoutes from './routes/orders.js';

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.ALLOWED_ORIGIN, credentials: true }));

app.get('/', (_req, res) => res.send('RAJESH SWEET STALL API running'));

app.use('/api/sweets', sweetsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/orders', ordersRoutes);

// Error handler fallback
app.use((err, _req, res, _next) => {
  console.error('Unhandled', err);
  res.status(500).json({ message: 'Server error' });
});

const PORT = process.env.PORT || 5000;

pingPools()
  .then(() => app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`)))
  .catch((e) => {
    console.error('DB connection failed', e);
    process.exit(1);
  });