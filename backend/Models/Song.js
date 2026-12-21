const mongoose = require('mongoose');

const songSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Song title is required'],
      trim: true,
      maxlength: [120, 'Song title must not exceed 120 characters'],
    },
    lyrics: {
      type: String,
      required: [true, 'Song lyrics are required'],
      trim: true,
      maxlength: [20000, 'Song lyrics must not exceed 20000 characters'],
    },
    audio: {
      type: String,
      default: null,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Song', songSchema);
