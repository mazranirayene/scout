const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const troopsDir = path.join(__dirname, '..', 'uploads', 'troops');
fs.mkdirSync(troopsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, troopsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `troop-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const troopUpload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (allowedImageTypes.includes(file.mimetype)) {
      return cb(null, true);
    }
    const error = new Error('Troop logo must be an image (JPG, PNG, WEBP or GIF)');
    error.code = 'INVALID_FILE_TYPE';
    return cb(error);
  },
  limits: { fileSize: 10 * 1024 * 1024 },
});

module.exports = troopUpload;
