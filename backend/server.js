const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const paymentController = require('./controllers/paymentController');

const app = express();

// Middleware
// Allow local dev, the configured production frontend(s), and Vercel preview
// deployments for this project (preview URLs vary per branch/deployment).
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'https://tiffinbox-five.vercel.app',
  process.env.FRONTEND_URL,
  process.env.ADMIN_URL
].filter(Boolean);

const vercelPreviewOrigin = /^https:\/\/tiffinbox-[a-z0-9-]+-vybhvdevs-projects\.vercel\.app$/i;

app.use(cors({
  origin: (origin, callback) => {
    // Requests without an Origin header (curl, server-to-server, Razorpay webhook) are allowed.
    if (!origin || allowedOrigins.includes(origin) || vercelPreviewOrigin.test(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));

// Razorpay webhook needs the raw request body for HMAC signature verification,
// so it must be mounted BEFORE express.json() parses the body.
app.post(
  '/api/payments/webhook',
  express.raw({ type: 'application/json' }),
  paymentController.webhook
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/subscriptions', require('./routes/subscriptions'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/plans', require('./routes/plans'));
app.use('/api/admin', require('./routes/admin'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'TiffinBox API is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB');
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
      console.log(`🚀 TiffinBox API running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

module.exports = app;
