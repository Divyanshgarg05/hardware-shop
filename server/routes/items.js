import { Router } from 'express';
import mongoose from 'mongoose';
import Item from '../models/Item.js';
import cloudinary from '../config/cloudinary.js';
import requireAuth from '../middleware/auth.js';
import upload, { deleteCloudinaryImage, uploadToCloudinary } from '../middleware/upload.js';

const router = Router();
const allowedFields = ['name', 'category', 'brand', 'description', 'price', 'unit', 'inStock'];
const allowedQueryFields = ['search', 'category', 'page', 'limit'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error('Invalid item ID');
    error.status = 400;
    throw error;
  }
}

function validateQuery(query) {
  if (Object.keys(query).some((key) => !allowedQueryFields.includes(key))) {
    const error = new Error('Unexpected query parameter');
    error.status = 400;
    throw error;
  }
  for (const key of ['search', 'category']) {
    if (query[key] !== undefined && typeof query[key] !== 'string') {
      const error = new Error(`${key} must be a string`);
      error.status = 400;
      throw error;
    }
  }
}

function parsePageValue(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    const error = new Error('Pagination values must be positive integers');
    error.status = 400;
    throw error;
  }
  return Math.min(Number(value), maximum);
}

function parseItemFields(body, creating) {
  if (!body || Array.isArray(body) || typeof body !== 'object') {
    const error = new Error('Item fields are required');
    error.status = 400;
    throw error;
  }
  if (Object.keys(body).some((key) => !allowedFields.includes(key))) {
    const error = new Error('Unexpected item field');
    error.status = 400;
    throw error;
  }
  if (creating && (typeof body.name !== 'string' || !body.name.trim()
    || typeof body.category !== 'string' || !body.category.trim())) {
    const error = new Error('Name and category are required');
    error.status = 400;
    throw error;
  }
  if (!creating && Object.keys(body).length === 0) return {};

  const values = { ...body };
  for (const key of ['name', 'category', 'brand', 'description', 'unit']) {
    if (values[key] !== undefined && typeof values[key] !== 'string') {
      const error = new Error(`${key} must be a string`);
      error.status = 400;
      throw error;
    }
  }
  if (values.price !== undefined) {
    const price = Number(values.price);
    if (values.price === '' || !Number.isFinite(price) || price < 0) {
      const error = new Error('Price must be a non-negative number');
      error.status = 400;
      throw error;
    }
    values.price = price;
  }
  if (values.inStock !== undefined) {
    if (values.inStock === true || values.inStock === 'true') values.inStock = true;
    else if (values.inStock === false || values.inStock === 'false') values.inStock = false;
    else {
      const error = new Error('inStock must be a boolean');
      error.status = 400;
      throw error;
    }
  }
  return values;
}

async function cleanUpNewPhoto(photo, cloudinaryClient) {
  try {
    await deleteCloudinaryImage(photo.publicId, cloudinaryClient);
  } catch {
    console.error('Failed to clean up an uncommitted Cloudinary photo');
  }
}

export function createItemRouter({
  ItemModel = Item,
  cloudinaryClient = cloudinary,
  authMiddleware = requireAuth
} = {}) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      validateQuery(req.query);
      const page = parsePageValue(req.query.page, 1, Number.MAX_SAFE_INTEGER);
      const limit = parsePageValue(req.query.limit, 20, 100);
      const filter = {};
      if (req.query.category?.trim()) {
        filter.category = new RegExp(`^${escapeRegex(req.query.category.trim())}$`, 'i');
      }
      if (req.query.search?.trim()) {
        const search = new RegExp(escapeRegex(req.query.search.trim()), 'i');
        filter.$or = [
          { name: search },
          { category: search },
          { brand: search },
          { description: search }
        ];
      }

      const [items, total] = await Promise.all([
        ItemModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
        ItemModel.countDocuments(filter)
      ]);
      res.json({
        items,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) }
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      validateId(req.params.id);
      const item = await ItemModel.findById(req.params.id);
      if (!item) return res.status(404).json({ message: 'Item not found' });
      res.json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', authMiddleware, upload.single('image'), async (req, res, next) => {
    let photo;
    try {
      const fields = parseItemFields(req.body, true);
      if (!req.file) {
        return res.status(400).json({ message: 'Photo is required' });
      }
      photo = await uploadToCloudinary(req.file, cloudinaryClient);
      const item = new ItemModel({ ...fields, image: photo });
      try {
        await item.save();
      } catch (error) {
        await cleanUpNewPhoto(photo, cloudinaryClient);
        throw error;
      }
      res.status(201).json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.put('/:id', authMiddleware, upload.single('image'), async (req, res, next) => {
    let newPhoto;
    try {
      validateId(req.params.id);
      const fields = parseItemFields(req.body, false);
      const item = await ItemModel.findById(req.params.id);
      if (!item) return res.status(404).json({ message: 'Item not found' });
      if (Object.keys(fields).length === 0 && !req.file) {
        return res.status(400).json({ message: 'Provide item fields or a replacement photo' });
      }

      const oldPhotoId = item.image.publicId;
      if (req.file) newPhoto = await uploadToCloudinary(req.file, cloudinaryClient);
      Object.assign(item, fields);
      if (newPhoto) item.image = newPhoto;
      try {
        await item.save();
      } catch (error) {
        if (newPhoto) await cleanUpNewPhoto(newPhoto, cloudinaryClient);
        throw error;
      }

      if (newPhoto) await deleteCloudinaryImage(oldPhotoId, cloudinaryClient);
      res.json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:id', authMiddleware, async (req, res, next) => {
    try {
      validateId(req.params.id);
      const item = await ItemModel.findById(req.params.id);
      if (!item) return res.status(404).json({ message: 'Item not found' });

      await item.deleteOne();
      await deleteCloudinaryImage(item.image.publicId, cloudinaryClient);
      res.json({ message: 'Item deleted' });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export default createItemRouter();
