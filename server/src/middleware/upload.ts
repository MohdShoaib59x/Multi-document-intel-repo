import multer from 'multer';
import { config } from '../config.js';
import { isAllowedUpload } from '../services/ingestion/index.js';
import { AppError } from '../utils/errors.js';

const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: {
    fileSize: config.maxFileSizeMb * 1024 * 1024,
    files: config.maxFilesPerUpload,
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedUpload(file.originalname, file.mimetype)) {
      cb(
        new AppError(
          400,
          'UNSUPPORTED_TYPE',
          `Unsupported file type: ${file.originalname}. Allowed: PDF, TXT, CSV, PNG, JPG, WEBP.`,
        ),
      );
      return;
    }
    cb(null, true);
  },
});
