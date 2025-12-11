const multer = require('multer');
const path = require('path');
const fs = require('fs');
const {
  sanitizeTipo,
  isExtensionAllowed,
  isMimeTypeAllowed,
  MAX_FILE_SIZE_BYTES,
  formatFileName
} = require('../constants/documents');

// Usa diretório configurável e, por padrão, grava dentro de backend/uploads (evita tentar criar em /app)
const baseDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(__dirname, '../../uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const userId = req.user?.id || 'anon';
    const tipo = sanitizeTipo(req.body?.tipo);
    const dir = path.join(baseDir, tipo, String(userId));
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const userId = req.user?.id || 'anon';
    const tipo = sanitizeTipo(req.body?.tipo);
    const novoNome = formatFileName(tipo, userId, file.originalname);
    cb(null, novoNome);
  }
});

function fileFilter(req, file, cb) {
  const tipo = sanitizeTipo(req.body?.tipo);
  const ext = path.extname(file.originalname).toLowerCase();
  if (!isExtensionAllowed(tipo, ext) || !isMimeTypeAllowed(tipo, file.mimetype)) {
    return cb(new Error('Formato nao permitido para este tipo de documento.'), false);
  }
  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES
  }
});

module.exports = upload;
