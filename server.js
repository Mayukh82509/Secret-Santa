require('dotenv').config();
const express = require('express');
const { MongoClient, ServerApiVersion } = require('mongodb');
const crypto = require('crypto');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: { version: ServerApiVersion.v1, strict: true, deprecationErrors: true }
});

let db;
const adminTokens = new Set();

async function connectDB() {
  await client.connect();
  db = client.db('secret_santa');
  await db.collection('employees').createIndex({ code: 1 }, { unique: true });
  console.log('Connected to MongoDB Atlas');
}

function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (!token || !adminTokens.has(token)) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

// Admin setup & login
app.post('/api/admin/setup', async (req, res) => {
  const { pin } = req.body;
  if (!pin || pin.length < 4) return res.status(400).json({ error: 'PIN must be at least 4 characters' });
  const existing = await db.collection('config').findOne({ key: 'admin' });
  if (existing) return res.status(400).json({ error: 'Admin PIN already set' });
  const hash = crypto.createHash('sha256').update(pin).digest('hex');
  await db.collection('config').insertOne({ key: 'admin', pin: hash, gameActive: false });
  const token = crypto.randomBytes(32).toString('hex');
  adminTokens.add(token);
  res.json({ token });
});

app.post('/api/admin/login', async (req, res) => {
  const { pin } = req.body;
  const config = await db.collection('config').findOne({ key: 'admin' });
  if (!config) return res.status(404).json({ error: 'Admin not set up yet', needsSetup: true });
  const hash = crypto.createHash('sha256').update(pin).digest('hex');
  if (hash !== config.pin) return res.status(401).json({ error: 'Invalid PIN' });
  const token = crypto.randomBytes(32).toString('hex');
  adminTokens.add(token);
  res.json({ token });
});

app.get('/api/admin/status', async (req, res) => {
  const config = await db.collection('config').findOne({ key: 'admin' });
  res.json({ needsSetup: !config, gameActive: config?.gameActive || false });
});

// Employees
app.get('/api/employees', requireAdmin, async (req, res) => {
  const employees = await db.collection('employees').find().sort({ code: 1 }).toArray();
  res.json(employees);
});

app.post('/api/employees', requireAdmin, async (req, res) => {
  const { name, code } = req.body;
  if (!name?.trim() || !code?.trim()) return res.status(400).json({ error: 'Name and code are required' });
  try {
    await db.collection('employees').insertOne({ name: name.trim(), code: code.trim().toUpperCase() });
    res.json({ success: true });
  } catch (e) {
    if (e.code === 11000) return res.status(400).json({ error: 'Employee code already exists' });
    throw e;
  }
});

app.post('/api/employees/bulk', requireAdmin, async (req, res) => {
  const { employees } = req.body;
  if (!Array.isArray(employees) || employees.length === 0) return res.status(400).json({ error: 'Provide an array of employees' });
  const docs = employees
    .filter(e => e.name?.trim() && e.code?.trim())
    .map(e => ({ name: e.name.trim(), code: e.code.trim().toUpperCase() }));
  if (docs.length === 0) return res.status(400).json({ error: 'No valid employees found' });
  try {
    const result = await db.collection('employees').insertMany(docs, { ordered: false });
    res.json({ inserted: result.insertedCount });
  } catch (e) {
    if (e.code === 11000) {
      const inserted = e.result?.insertedCount || 0;
      return res.json({ inserted, warning: 'Some duplicates were skipped' });
    }
    throw e;
  }
});

app.delete('/api/employees/:code', requireAdmin, async (req, res) => {
  await db.collection('employees').deleteOne({ code: req.params.code.toUpperCase() });
  res.json({ success: true });
});

// Allocation
app.post('/api/allocate', requireAdmin, async (req, res) => {
  const employees = await db.collection('employees').find().toArray();
  if (employees.length < 3) return res.status(400).json({ error: 'Need at least 3 employees' });

  const allCodes = new Set(employees.map(e => e.code));
  const forcedRaw = { 'IML0002': 'IML0007', 'IML0006': 'IML0009' };
  const forced = {};
  for (const [g, r] of Object.entries(forcedRaw)) {
    if (allCodes.has(g) && allCodes.has(r)) forced[g] = r;
  }
  const forcedRecipients = new Set(Object.values(forced));
  const forcedGivers = new Set(Object.keys(forced));

  const freeGivers = employees.filter(e => !forcedGivers.has(e.code));
  const freeRecipients = employees.filter(e => !forcedRecipients.has(e.code));

  // Sattolo's on the free pool — retry if any self-assignment
  let shuffled;
  let attempts = 0;
  do {
    shuffled = [...freeRecipients];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * i);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    attempts++;
  } while (freeGivers.some((e, i) => e.code === shuffled[i].code) && attempts < 100);

  const byCode = Object.fromEntries(employees.map(e => [e.code, e]));
  const allocations = [];

  for (const [giverCode, recipCode] of Object.entries(forced)) {
    const giver = byCode[giverCode];
    const recip = byCode[recipCode];
    if (giver && recip) {
      allocations.push({ giverCode: giver.code, giverName: giver.name, recipientCode: recip.code, recipientName: recip.name, year: new Date().getFullYear() });
    }
  }

  freeGivers.forEach((emp, i) => {
    allocations.push({ giverCode: emp.code, giverName: emp.name, recipientCode: shuffled[i].code, recipientName: shuffled[i].name, year: new Date().getFullYear() });
  });

  await db.collection('allocations').deleteMany({});
  await db.collection('allocations').insertMany(allocations);
  await db.collection('config').updateOne({ key: 'admin' }, { $set: { gameActive: true } });

  res.json({ allocations });
});

app.get('/api/allocations', requireAdmin, async (req, res) => {
  const allocations = await db.collection('allocations').find().sort({ giverName: 1 }).toArray();
  res.json(allocations);
});

app.delete('/api/allocations', requireAdmin, async (req, res) => {
  await db.collection('allocations').deleteMany({});
  await db.collection('config').updateOne({ key: 'admin' }, { $set: { gameActive: false } });
  res.json({ success: true });
});

// Employee lookup (no admin required)
app.get('/api/allocation/:code', async (req, res) => {
  const config = await db.collection('config').findOne({ key: 'admin' });
  if (!config?.gameActive) return res.status(404).json({ error: 'Game has not started yet' });
  const allocation = await db.collection('allocations').findOne({ giverCode: req.params.code.toUpperCase() });
  if (!allocation) return res.status(404).json({ error: 'Employee code not found' });
  res.json({ recipientName: allocation.recipientName, recipientCode: allocation.recipientCode, giverName: allocation.giverName });
});

let dbReady = connectDB().catch(err => {
  console.error('Failed to connect to MongoDB:', err.message);
  process.exit(1);
});

module.exports = { app, dbReady };

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  dbReady.then(() => {
    app.listen(PORT, () => console.log(`Secret Santa running at http://localhost:${PORT}`));
  });
}
