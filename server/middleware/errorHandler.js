import multer from 'multer';
import mongoose from 'mongoose';

export function notFoundHandler(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.path}`);
  error.status = 404;
  next(error);
}

export default function errorHandler(error, req, res, next) {
  let status = Number.isInteger(error.status) ? error.status : 500;
  let message = status < 500 ? error.message : 'Internal server error';

  if (error instanceof multer.MulterError) {
    status = 400;
    message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Photo must be 5 MB or smaller'
      : 'Invalid photo upload';
  } else if (error instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = 'Item validation failed';
  } else if (error instanceof mongoose.Error.CastError) {
    status = 400;
    message = 'Invalid ID';
  } else if (error?.name === 'MongooseServerSelectionError'
    || (error?.name === 'MongooseError' && /buffering timed out/i.test(error.message))) {
    status = 503;
    message = 'Database temporarily unavailable. Check the MongoDB connection and try again.';
  } else if (error?.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON body';
  }

  if (status >= 500) {
    console.error('Request failed:', error?.name || 'Error');
  }

  res.status(status).json({ message });
}
