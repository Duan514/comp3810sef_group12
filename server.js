// COMP3810SEF Group 12 Campus Second-hand Market
process.env.SMTP_HOST = "smtp.qq.com";
process.env.SMTP_PORT = 465;
process.env.SMTP_SECURE = true;
process.env.SMTP_USER = "1056833469@qq.com";
process.env.SMTP_PASS = "muznvvyyacpbbcgh";
process.env.MAIL_FROM = "1056833469@qq.com";

//Connect to mongoDB
if (!process.env.MONGODB_URI) {
  process.env.MONGODB_URI = "mongodb+srv://Cdg111:Chendegao123@cluster0.vxksxkp.mongodb.net/?retryWrites=true&w=majority";
}

//Load environment variables
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const path = require('path');

const Item = require('./models/Item');
require('./models/User');
const authRouter = require('./routes/auth'); 
const itemsRouter = require('./routes/items'); 
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

//middleware
app.set('view engine', 'ejs');                 
app.use(express.json());                       
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({                              
  secret: process.env.SESSION_SECRET || 'my-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false, 
    maxAge: 24 * 60 * 60 * 1000 
  }
}));


// GET items and filter it
app.get('/api/items', async (req, res) => {
  const items = await Item.searchItems(req.query); 
  res.json(items);
});

// GET items and query items record
app.get('/api/items/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid id: ' + req.params.id });
  }
  const item = await Item.findById(req.params.id).populate('seller', 'username email'); // L6
  if (!item) return res.status(404).json({ error: 'Item not found' });
  res.json(item);
});

// POST create new items
app.post('/api/items', async (req, res) => {
  const body = req.body || {};

  // The seller always comes from the login session, never from the request body
  const sessionUser = req.session.user;
  const seller = sessionUser ? sessionUser._id : undefined;
//create items data
  const item = await Item.create({
    title: body.title,
    description: body.description,
    price: body.price,
    category: body.category,
    condition: body.condition || undefined,
    // Contact information lets buyers reach the seller
    contact: typeof body.contact === 'string' ? body.contact.trim().slice(0, 120) : undefined,
    // Photo urls can be passed by the API as well, the schema refuses more than 5
    images: Array.isArray(body.images) ? body.images.slice(0, 5) : undefined,
    seller: seller, 
    status: body.status || undefined
  });
  res.status(201).location('/api/items/' + item._id).json(item);
});

// seller is not updatable here: ownership only changes through the web login session
const UPDATABLE = ['title', 'description', 'price', 'category', 'condition', 'contact', 'status'];

//update items
app.put('/api/items/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid id: ' + req.params.id });
  }
  const body = req.body || {};
  const updates = {};
  UPDATABLE.forEach((field) => {
    if (body[field] !== undefined && body[field] !== '') updates[field] = body[field];
  });
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'No updatable field provided', allowedFields: UPDATABLE });
  }
  const item = await Item.findByIdAndUpdate( 
    req.params.id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  );
  if (!item) return res.status(404).json({ error: 'Item not found' });
  res.json(item);
});

// Delete item
app.delete('/api/items/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid id: ' + req.params.id });
  }
  const item = await Item.findByIdAndDelete(req.params.id); // L6
  if (!item) return res.status(404).json({ error: 'Item not found' });
  res.json({ success: true, message: 'Item deleted', deletedId: item._id });
});

// Unmatched eror
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Unknown API endpoint: ' + req.method + ' ' + req.originalUrl });
});


// login register verify forgot-passord

app.use('/', authRouter);   // Auth routes: /login /register /verify /forgot-password ...
app.use('/', itemsRouter);  // Web CRUD: /list /add /edit /delete-item/:id
app.use('/', adminRouter);  // Administrator console: /admin (users + listings)

app.use((req, res) => {
  res.status(404).type('text/plain').send('404 Not Found: ' + req.method + ' ' + req.originalUrl);
});


//Handle error
app.use((err, req, res, next) => {
  let status = err.status || err.statusCode || 500;
  if (err.name === 'ValidationError' || err.name === 'CastError') status = 400;
  // multer upload errors (too many photos, file too large, wrong type)
  if (err.name === 'MulterError') {
    status = 400;
    if (err.code === 'LIMIT_FILE_COUNT') err.message = 'Too many files: a listing can hold at most 5 images';
    if (err.code === 'LIMIT_FILE_SIZE') err.message = 'Each image must be smaller than 5 MB';
  }
  if (err.type === 'entity.parse.failed') { status = 400; err.message = 'Invalid JSON body'; }
  if (status >= 500) console.error(err);
  if (req.path.startsWith('/api')) return res.status(status).json({ error: err.message });
  res.status(status).type('text/plain').send('Error: ' + err.message);
});

//Connect to MongoDB 
async function start() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is missing');
    process.exit(1);
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 }); // L5
  console.log('MongoDB connected:', mongoose.connection.name);
  app.listen(PORT, () => console.log('Server: http://localhost:' + PORT)); 
}

start().catch((err) => {
  console.error('MongoDB connection failed:', err.message);
  console.error('Check your MongoDB URI / Atlas IP whitelist. If 8.8.8.8 is blocked, comment out dns.setServers.');
  process.exit(1);
});
