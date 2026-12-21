const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const receiptsDir = path.join(__dirname, '..', 'uploads', 'receipts');
fs.mkdirSync(receiptsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, receiptsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `receipt-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const allowedReceiptTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];

const receiptUpload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (allowedReceiptTypes.includes(file.mimetype)) {
      return cb(null, true);
    }
    const error = new Error('Receipt must be an image or a PDF file (JPG, PNG, WEBP, GIF or PDF)');
    error.code = 'INVALID_FILE_TYPE';
    return cb(error);
  },
  limits: { fileSize: 10 * 1024 * 1024 },
});

module.exports = receiptUpload;
