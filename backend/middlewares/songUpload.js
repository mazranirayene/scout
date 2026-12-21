const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const songsDir = path.join(__dirname, '..', 'uploads', 'songs');
fs.mkdirSync(songsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, songsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `song-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const allowedAudioExtensions = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.webm', '.flac'];

const songUpload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype.startsWith('audio/') || allowedAudioExtensions.includes(ext)) {
      return cb(null, true);
    }
    const error = new Error('Song audio must be an audio file (MP3, WAV, OGG, M4A, AAC or WEBM)');
    error.code = 'INVALID_FILE_TYPE';
    return cb(error);
  },
  limits: { fileSize: 10 * 1024 * 1024 },
});

module.exports = songUpload;
