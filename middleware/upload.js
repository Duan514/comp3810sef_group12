// Image upload for listings.
// multer stores the chosen photos in public/uploads and refuses anything that is not an image.
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_IMAGES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB per photo
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// public/uploads is created once at start up
const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || '').toLowerCase();
    cb(null, Date.now() + '-' + crypto.randomBytes(6).toString('hex') + ext);
  }
});

const uploader = multer({
  storage: storage,
  limits: { fileSize: MAX_FILE_SIZE, files: MAX_IMAGES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      const err = new Error('Only JPG / PNG / WEBP / GIF images are allowed');
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  }
});

// Accept at most 5 files in the "images" field (multipart/form-data only)
const uploadImages = uploader.array('images', MAX_IMAGES);

// Turn the multipart text field into an array (a single value arrives as a string)
function toArray(value) {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

// Public url of an uploaded photo
function imageUrl(file) {
  return '/uploads/' + file.filename;
}

// Delete the photos of a failed request so no orphan file stays on disk
function removeFiles(files) {
  toArray(files).forEach((file) => {
    if (file && file.path) fs.unlink(file.path, () => {});
  });
}

// Delete stored photos by their public url (/uploads/xxx)
function removeImageUrls(urls) {
  toArray(urls).forEach((url) => {
    const name = path.basename(String(url || ''));
    if (!name || name === '.' || name === '..') return;
    fs.unlink(path.join(UPLOAD_DIR, name), () => {});
  });
}

module.exports = { uploadImages, toArray, imageUrl, removeFiles, removeImageUrls, UPLOAD_DIR, MAX_IMAGES, MAX_FILE_SIZE };
