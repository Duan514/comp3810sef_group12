// Web marketplace routes: /list /add /edit/:id /items/:id/status /delete-item/:id
// The administrator console lives in routes/admin.js
const express = require('express');
const Item = require('../models/Item');
const requireLogin = require('../middleware/auth');
const { uploadImages, imageUrl, removeFiles, removeImageUrls, toArray, MAX_IMAGES } = require('../middleware/upload');
const router = express.Router();

// Helper functions
function textValue(v) {
  return (v ?? '').trim();
}
function priceValue(v) {
  const n = Number(v);
  return isNaN(n) ? null : n;
}
function validPrice(p) {
  return typeof p === 'number' && p >= 0;
}

// Render market.ejs
async function renderMarket(req, res, marketData) {
  res.render('market', { marketData });
}

// Shared validation for POST /add and POST /edit/:id (title / description / price / category)
function readListingForm(body, lang) {
  const errorMessages = {
    zh: { title: '名称必填且不超过60字', description: '描述必填且不超过300字', price: '价格必须大于等于0', category: '请选择分类', contact: '联系信息不超过120字', images: '图片最多 5 张' },
    en: { title: 'Title is required and max 60 chars', description: 'Description is required and max 300 chars', price: 'Price must be >=0', category: 'Category is required', contact: 'Contact information is max 120 chars', images: 'A listing can hold at most 5 images' }
  };
  const errs = errorMessages[lang];
  const fieldErrors = {};

  const title = textValue(body.title);
  const description = textValue(body.description);
  const price = priceValue(textValue(body.price));
  const category = textValue(body.category);
  const condition = textValue(body.condition);
  const contact = textValue(body.contact);

  if (!title || title.length > 60) fieldErrors.title = errs.title;
  if (!description || description.length > 300) fieldErrors.description = errs.description;
  if (!validPrice(price)) fieldErrors.price = errs.price;
  if (!category) fieldErrors.category = errs.category;
  if (contact.length > 120) fieldErrors.contact = errs.contact;

  return {
    fieldErrors,
    messages: errs,
    values: { title, description, price, category, condition: condition || undefined, contact: contact || undefined }
  };
}

// GET /list  - browse the market or the current user's own listings
router.get('/list', requireLogin, async (req, res) => {
  const currentUser = req.session.user;

  const view = req.query.view === 'mine' ? 'mine' : 'market';
  // default language is 'en'
  const lang = req.query.lang === 'zh' ? 'zh' : 'en'; 
  // notice is the flag the POST routes redirect with (created / updated / deleted / sold / relisted)
  const notice = req.query.notice;

  const filters = {
    title: textValue(req.query.title),
    category: textValue(req.query.category),
    minPrice: textValue(req.query.minPrice),
    maxPrice: textValue(req.query.maxPrice)
  };

  const min = priceValue(filters.minPrice);
  const max = priceValue(filters.maxPrice);
  const invalidRange = (filters.minPrice && !validPrice(min)) || (filters.maxPrice && !validPrice(max)) || (min != null && max != null && min > max);
  if (invalidRange) {
    return renderMarket(req, res, {
      username: currentUser.username,
      filters,
      view,
      notice,
      items: [],
      lang,
      isAdmin: currentUser.role === 'admin',
      error: lang === 'zh' ? '请输入有效的价格范围。' : 'Enter a valid price range.'
    });
  }

  const searchParams = { ...filters };
  if (view === 'mine') {
    searchParams.seller = currentUser._id;
  }

  const searchItems = await Item.searchItems(searchParams);

  const items = searchItems.map(item => {
    const obj = item.toObject();
    obj.isOwner = obj.seller?._id.toString() === currentUser._id.toString();
    obj.sellerName = obj.seller?.username;
    return obj;
  });

  return renderMarket(req, res, {
    username: currentUser.username,
    filters,
    view,
    notice,
    items,
    lang, 
    isAdmin: currentUser.role === 'admin'
  });
});

// GET /add  - show the empty publish form
router.get('/add', requireLogin, async (req, res) => {
  const currentUser = req.session.user;

  const lang = req.query.lang === 'zh' ? 'zh' : 'en'; 
  renderMarket(req, res, {
    username: currentUser.username,
    view: 'add',
    filters: {},
    items: [],
    lang,
    maxImages: MAX_IMAGES,
    isAdmin: currentUser.role === 'admin'
  });
});

// POST /add  - create a listing owned by the logged in user (up to 5 photos)
router.post('/add', requireLogin, uploadImages, async (req, res) => {
  const currentUser = req.session.user;

  const lang = req.query.lang === 'zh' ? 'zh' : 'en'; 
  const { fieldErrors, values } = readListingForm(req.body || {}, lang);
  const uploaded = toArray(req.files).map(imageUrl);

  if (uploaded.length > MAX_IMAGES) fieldErrors.images = 'A listing can hold at most ' + MAX_IMAGES + ' images';

  if (Object.keys(fieldErrors).length > 0) {
    // Do not keep the photos of a rejected form
    removeFiles(req.files);
    return renderMarket(req, res, {
      username: currentUser.username,
      view: 'add',
      filters: {},
      items: [],
      formValues: req.body,
      fieldErrors,
      lang,
      maxImages: MAX_IMAGES,
      isAdmin: currentUser.role === 'admin'
    });
  }

  const newItem = new Item({
    title: values.title,
    description: values.description,
    price: values.price,
    category: values.category,
    condition: values.condition,
    contact: values.contact,
    images: uploaded,
    seller: currentUser._id,
    status: 'Available'
  });
  await newItem.save();
  return res.redirect(`/list?view=mine&notice=created&lang=${lang}`);
});

// GET /edit/:id  - show the edit form (owner or admin only)
router.get('/edit/:id', requireLogin, async (req, res) => {
  const currentUser = req.session.user;

  const lang = req.query.lang === 'zh' ? 'zh' : 'en'; 
  
  const item = await Item.findById(req.params.id).populate('seller');
  if (!item) return res.status(404).send('Item not found');
  // A listing created through the REST API has no seller, so it can only be managed by an administrator
  const isOwner = item.seller && item.seller._id.toString() === currentUser._id.toString();
  if (!isOwner && currentUser.role !== 'admin') {
    return res.status(403).send('No permission');
  }
  return renderMarket(req, res, {
    username: currentUser.username,
    view: 'edit',
    editId: req.params.id,
    editItem: item.toObject(),
    filters: {},
    items: [],
    lang,
    maxImages: MAX_IMAGES,
    isAdmin: currentUser.role === 'admin'
  });
});

// POST /edit/:id  - save the edited listing, the photos can be removed and added (max 5 in total)
router.post('/edit/:id', requireLogin, uploadImages, async (req, res) => {
  const currentUser = req.session.user;

  const lang = req.query.lang === 'zh' ? 'zh' : 'en'; 
  const { fieldErrors, values } = readListingForm(req.body || {}, lang);

  const item = await Item.findById(req.params.id);
  if (!item) {
    removeFiles(req.files);
    return res.status(404).send('Item not found');
  }
  const isOwner = item.seller && item.seller.toString() === currentUser._id.toString();
  if (!isOwner && currentUser.role !== 'admin') {
    removeFiles(req.files);
    return res.status(403).send('No permission');
  }

  // Photos ticked for removal are dropped, the newly uploaded ones are appended
  const removeList = toArray((req.body || {}).removeImages).map(String);
  const kept = (item.images || []).filter((url) => !removeList.includes(url));
  const uploaded = toArray(req.files).map(imageUrl);
  const images = kept.concat(uploaded);

  if (images.length > MAX_IMAGES) {
    fieldErrors.images = 'A listing can hold at most ' + MAX_IMAGES + ' images (currently ' + images.length + ')';
  }

  if (Object.keys(fieldErrors).length > 0) {
    removeFiles(req.files);
    return renderMarket(req, res, {
      username: currentUser.username,
      view: 'edit',
      editId: req.params.id,
      editItem: item.toObject(),
      filters: {},
      items: [],
      formValues: req.body,
      fieldErrors,
      lang,
      maxImages: MAX_IMAGES,
      isAdmin: currentUser.role === 'admin'
    });
  }

  item.title = values.title;
  item.description = values.description;
  item.price = values.price;
  item.category = values.category;
  item.condition = values.condition;
  item.contact = values.contact;
  item.images = images;
  await item.save();

  // Only drop the files after the new document is safely stored
  removeImageUrls(removeList);

  return res.redirect(`/list?view=mine&notice=updated&lang=${lang}`);
});

// POST /items/:id/status  - mark sold or relist
router.post('/items/:id/status', requireLogin, async (req, res) => {
  const currentUser = req.session.user;

  const lang = req.query.lang === 'zh' ? 'zh' : 'en'; 
  const { status } = req.body || {};
  if (!['Available','Sold'].includes(status)) return res.status(400).send('Invalid status');
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).send('Item not found');
  const isOwner = item.seller && item.seller.toString() === currentUser._id.toString();
  if (!isOwner && currentUser.role !== 'admin') {
    return res.status(403).send('No permission');
  }
  item.status = status;
  await item.save();
  const notice = status === 'Sold' ? 'sold' : 'relisted';
  return res.redirect(`/list?view=mine&notice=${notice}&lang=${lang}`);
});

// POST /delete-item/:id  - delete a listing (owner or admin only)
router.post('/delete-item/:id', requireLogin, async (req, res) => {
  try {
    const currentUser = req.session.user;

    const lang = req.query.lang === 'zh' ? 'zh' : 'en'; 
    
    const item = await Item.findById(req.params.id);
    if (!item) return res.redirect(`/list?lang=${lang}`);
    
    const isOwner = item.seller && item.seller.toString() === currentUser._id.toString();
    const isAdmin = currentUser.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).send('No permission');
    }
    
    await Item.deleteOne({ _id: item._id });
    removeImageUrls(item.images);
    console.log(`Item deleted: ${item.title} by ${currentUser.username}`);
    
    // Check the referrer to decide where to redirect
    const referer = req.get('Referrer') || '';
    if (referer.includes('/admin')) {
      return res.redirect('/admin?notice=item-deleted');
    } else if (referer.includes('view=mine')) {
      return res.redirect(`/list?view=mine&notice=deleted&lang=${lang}`);
    } else {
      return res.redirect(`/list?notice=deleted&lang=${lang}`);
    }
    
  } catch (err) {
    console.error("Delete route error:", err);
    return res.status(500).send('Internal server error');
  }
});

module.exports = router;
