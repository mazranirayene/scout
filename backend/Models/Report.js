const mongoose = require('mongoose');

const REPORT_CATEGORIES = ['Camp_Report', 'Annual_Report', 'Decision', 'Rule', 'Objective'];
const REPORT_STATUSES = ['draft', 'published'];
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

const reportSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [150, 'Title must not exceed 150 characters'],
    },
    category: {
      type: String,
      enum: REPORT_CATEGORIES,
      required: [true, 'Category is required'],
    },
    year: {
      type: Number,
      required: [true, 'Year is required'],
      min: [MIN_YEAR, `Year must be between ${MIN_YEAR} and ${MAX_YEAR}`],
      max: [MAX_YEAR, `Year must be between ${MIN_YEAR} and ${MAX_YEAR}`],
    },
    summary: {
      type: String,
      required: [true, 'Summary is required'],
      trim: true,
      maxlength: [300, 'Summary must not exceed 300 characters'],
    },
    content: {
      type: String,
      required: [true, 'Content is required'],
      trim: true,
      maxlength: [20000, 'Content must not exceed 20000 characters'],
    },
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: 'published',
    },
    troop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Troop',
      default: null,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Report', reportSchema);
module.exports.REPORT_CATEGORIES = REPORT_CATEGORIES;
module.exports.REPORT_STATUSES = REPORT_STATUSES;
module.exports.MIN_YEAR = MIN_YEAR;
module.exports.MAX_YEAR = MAX_YEAR;
