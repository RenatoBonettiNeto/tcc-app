const path = require('path');

const DOCUMENT_TYPE_CONFIG = {
  curriculo: {
    label: 'Curriculo',
    allowedExtensions: ['.pdf', '.doc', '.docx'],
    allowedMimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ],
    allowPrincipal: true
  },
  certificado: {
    label: 'Certificado',
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg'],
    allowPrincipal: true
  },
  diploma: {
    label: 'Diploma',
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg'],
    allowPrincipal: true
  },
  comprovante_curso: {
    label: 'Comprovante de curso',
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg'],
    allowPrincipal: true
  },
  portfolio: {
    label: 'Portfolio',
    allowedExtensions: ['.pdf', '.zip'],
    allowedMimeTypes: ['application/pdf', 'application/zip', 'application/x-zip-compressed']
  },
  carta_apresentacao: {
    label: 'Carta de apresentacao',
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg']
  },
  comprovante_idioma: {
    label: 'Comprovante de idioma',
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg']
  },
  certificacao_tecnica: {
    label: 'Certificacao tecnica',
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg']
  },
  laudo_pcd: {
    label: 'Laudo PCD',
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg']
  },
  documento_legal: {
    label: 'Documento legal',
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg']
  },
  outro: {
    label: 'Outro',
    allowedExtensions: ['.pdf', '.png', '.jpg', '.jpeg'],
    allowedMimeTypes: ['application/pdf', 'image/png', 'image/jpeg']
  }
};

const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const MAX_FILES_PER_USER = 20;
const DOCUMENT_STATUS = Object.freeze({
  ENVIADO: 'enviado',
  APROVADO: 'aprovado',
  REPROVADO: 'reprovado'
});
const DEFAULT_STATUS = DOCUMENT_STATUS.ENVIADO;
const BLOCKED_EXTENSIONS = new Set(['.exe', '.bat', '.cmd', '.sh', '.js', '.msi', '.com']);

const ALL_ALLOWED_EXTENSIONS = new Set(
  Object.values(DOCUMENT_TYPE_CONFIG)
    .flatMap(cfg => cfg.allowedExtensions)
);

const ALL_ALLOWED_MIME_TYPES = new Set(
  Object.values(DOCUMENT_TYPE_CONFIG)
    .flatMap(cfg => cfg.allowedMimeTypes)
);

function sanitizeTipo(tipo) {
  const key = String(tipo || '').toLowerCase();
  return DOCUMENT_TYPE_CONFIG[key] ? key : 'curriculo';
}

function isExtensionAllowed(tipo, extname) {
  const normalized = extname ? extname.toLowerCase() : '';
  if (BLOCKED_EXTENSIONS.has(normalized)) return false;
  const key = sanitizeTipo(tipo);
  return DOCUMENT_TYPE_CONFIG[key].allowedExtensions.includes(normalized);
}

function isMimeTypeAllowed(tipo, mimetype) {
  const key = sanitizeTipo(tipo);
  return DOCUMENT_TYPE_CONFIG[key].allowedMimeTypes.includes(mimetype);
}

function formatFileName(tipo, userId, originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const timestamp = Date.now();
  return `${sanitizeTipo(tipo)}_${userId}_${timestamp}${ext}`;
}

module.exports = {
  DOCUMENT_TYPE_CONFIG,
  MAX_FILE_SIZE_MB,
  MAX_FILE_SIZE_BYTES,
  MAX_FILES_PER_USER,
  DOCUMENT_STATUS,
  DEFAULT_STATUS,
  sanitizeTipo,
  isExtensionAllowed,
  isMimeTypeAllowed,
  BLOCKED_EXTENSIONS,
  ALL_ALLOWED_EXTENSIONS,
  ALL_ALLOWED_MIME_TYPES,
  formatFileName
};
