const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const equipmentDir = path.join(__dirname, '..', 'uploads', 'equipment');
fs.mkdirSync(equipmentDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, equipmentDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `equipment-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const equipmentUpload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (allowedImageTypes.includes(file.mimetype)) {
      return cb(null, true);
    }
    const error = new Error('Equipment photo must be an image (JPG, PNG, WEBP or GIF)');
    error.code = 'INVALID_FILE_TYPE';
    return cb(error);
  },
  limits: { fileSize: 10 * 1024 * 1024 },
});

module.exports = equipmentUpload;
