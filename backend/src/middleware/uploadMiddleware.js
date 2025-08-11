const multer = require('multer');
const path = require('path');
const fs = require('fs');

const baseDir = process.env.UPLOADS_DIR || path.resolve(__dirname, '../../../uploads');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const userId = req.user?.id;
        const tipo = (req.body?.tipo || 'curriculo').toLowerCase();
        const dir = path.join(baseDir, tipo, String(userId || 'sem_usuario'));
        fs.mkdirSync(dir, { recursive: true});
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const userId = req.user?.id || 'anon';
        const tipo = (req.body?.tipo || 'curriculo').toLowerCase();
        const ext = path.extname(file.originalname).toLowerCase();
        const timestamp = Date.now();
        cb(null, `${tipo}_${userId}_${timestamp}${ext}`);
    }
});

const allowed = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

function fileFilter(req, file, cb) {
  if (!allowed.has(file.mimetype)) {
    return cb(new Error('Tipo de arquivo não suportado. Use PDF/DOC/DOCX.'), false);
  }
  cb(null, true);
}

const limits = {
  fileSize: (Number(process.env.MAX_UPLOAD_MB || 5)) * 1024 * 1024
};

const upload = multer({ storage, fileFilter, limits });

module.exports = upload;