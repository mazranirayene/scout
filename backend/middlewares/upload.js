const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const uploadsRoot = path.join(__dirname, '..', 'uploads');
const dirs = {
  photo: path.join(uploadsRoot, 'profiles'),
  birthCertificate: path.join(uploadsRoot, 'certificates'),
};

for (const dir of Object.values(dirs)) {
  fs.mkdirSync(dir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, dirs[file.fieldname]),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const allowedTypes = {
  photo: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  birthCertificate: ['application/pdf'],
};

const fileFilter = (req, file, cb) => {
  if (allowedTypes[file.fieldname]?.includes(file.mimetype)) {
    return cb(null, true);
  }
  const error = new Error(
    file.fieldname === 'birthCertificate'
      ? 'Birth certificate must be a PDF file'
      : 'Profile photo must be an image (JPG, PNG, WEBP or GIF)'
  );
  error.code = 'INVALID_FILE_TYPE';
  cb(error);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

const removeUploadedFile = (file) => {
  if (file?.path) {
    fs.unlink(file.path, () => {});
  }
};

const removeUploadedFiles = (files) => {
  if (!files) return;
  Object.values(files).flat().forEach(removeUploadedFile);
};

module.exports = upload;
module.exports.removeUploadedFile = removeUploadedFile;
module.exports.removeUploadedFiles = removeUploadedFiles;
