//This file defines the Mongoose schema for the Item model, which represents an item in the marketplace. 

const mongoose = require('mongoose');

//All values accepted by the condition dropdown (optional field)
const CONDITIONS = ['New', 'Like New', 'Very Good', 'Good', 'Fair'];

//All values accepted by the listing status (Sold / Available only)
const STATUSES = ['Available', 'Sold'];

//Every listing may show at most 5 uploaded photos
const MAX_IMAGES = 5;

const itemSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  category: { type: String, required: true },
  condition: { type: String, enum: CONDITIONS },
  // How an interested buyer can reach the seller (phone / wechat / email ...)
  contact: { type: String, maxlength: 120 },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  status: { type: String, enum: STATUSES, default: 'Available' },
  //Uploaded photo urls such as /uploads/1712345678-ab12cd.jpg
  images: {
    type: [String],
    default: [],
    validate: {
      validator: (value) => value.length <= MAX_IMAGES,
      message: 'A listing can hold at most ' + MAX_IMAGES + ' images'
    }
  }
}, { timestamps: true });

//Escape user input so it cannot break the MongoDB regex engine
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

itemSchema.statics.searchItems = async function(queryParams) {
  let filter = {};
  if (queryParams.title) {
    filter.title = { $regex: escapeRegex(queryParams.title), $options: 'i' };
  }
  if (queryParams.category) {
    filter.category = queryParams.category;
  }
  if (queryParams.minPrice || queryParams.maxPrice) {
    filter.price = {};
    if (queryParams.minPrice) filter.price.$gte = Number(queryParams.minPrice);
    if (queryParams.maxPrice) filter.price.$lte = Number(queryParams.maxPrice);
  }
  if (queryParams.seller) {
    filter.seller = queryParams.seller;
  }
  return this.find(filter).populate('seller', '_id username');
};

module.exports = mongoose.model('Item', itemSchema);
module.exports.CONDITIONS = CONDITIONS;
module.exports.STATUSES = STATUSES;
module.exports.MAX_IMAGES = MAX_IMAGES;
