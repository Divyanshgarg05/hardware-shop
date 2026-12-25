import multer from 'multer';
import cloudinary from '../config/cloudinary.js';

const photoMimeTypes = new Map([
  ['image/jpeg', new Set(['.jpg', '.jpeg'])],
  ['image/png', new Set(['.png'])],
  ['image/webp', new Set(['.webp'])]
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    const extensions = photoMimeTypes.get(file.mimetype);
    const extension = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
    if (!extensions || !extensions.has(extension)) {
      const error = new Error('Photo must be a JPG, PNG, or WEBP image');
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  }
});

export function uploadToCloudinary(file, cloudinaryClient = cloudinary) {
  return new Promise((resolve, reject) => {
    const stream = cloudinaryClient.uploader.upload_stream(
      { folder: 'hardware-shop', resource_type: 'image' },
      (error, result) => {
        if (error || !result?.secure_url || !result.public_id) {
          const uploadError = new Error('Photo upload failed');
          uploadError.status = 502;
          return reject(uploadError);
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(file.buffer);
  });
}

export async function deleteCloudinaryImage(publicId, cloudinaryClient = cloudinary) {
  const result = await cloudinaryClient.uploader.destroy(publicId, { resource_type: 'image' });
  if (!['ok', 'not found'].includes(result?.result)) {
    const error = new Error('Photo deletion failed');
    error.status = 502;
    throw error;
  }
}

export default upload;
