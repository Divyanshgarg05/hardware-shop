import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { Writable } from 'node:stream';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import { createRequireAuth } from '../middleware/auth.js';
import errorHandler, { notFoundHandler } from '../middleware/errorHandler.js';
import { createAuthRouter } from '../routes/auth.js';
import { createItemRouter } from '../routes/items.js';

const adminId = '507f1f77bcf86cd799439011';
const itemId = '507f191e810c19729de860ea';
const adminEmail = 'admin@example.test';
const adminPassword = 'test-password-only';
const adminPasswordHash = await bcrypt.hash(adminPassword, 4);

function createMemoryModels() {
  const records = new Map();
  const admin = {
    id: adminId,
    _id: adminId,
    email: adminEmail,
    passwordHash: adminPasswordHash
  };
  let nextItemId = 1;

  class MemoryItem {
    constructor(values) {
      Object.assign(this, values);
      this.id = (nextItemId++).toString(16).padStart(24, '0');
      this._id = this.id;
      this.createdAt = new Date(nextItemId);
    }

    async save() {
      if (MemoryItem.failNextSave) {
        MemoryItem.failNextSave = false;
        throw new Error('Simulated database save failure');
      }
      records.set(this.id, this);
      return this;
    }

    async deleteOne() {
      records.delete(this.id);
    }
  }

  MemoryItem.failNextSave = false;
  MemoryItem.findById = async (id) => {
    const item = records.get(id);
    return item ? Object.assign(Object.create(MemoryItem.prototype), structuredClone(item)) : null;
  };
  MemoryItem.find = (filter) => {
    let offset = 0;
    let maximum = 20;
    const query = {
      sort() {
        return this;
      },
      skip(value) {
        offset = value;
        return this;
      },
      limit(value) {
        maximum = value;
        return this;
      },
      then(resolve, reject) {
        const matching = [...records.values()]
          .filter((item) => matchesFilter(item, filter))
          .sort((left, right) => right.createdAt - left.createdAt)
          .slice(offset, offset + maximum);
        return Promise.resolve(matching).then(resolve, reject);
      }
    };
    return query;
  };
  MemoryItem.countDocuments = async (filter) => (
    [...records.values()].filter((item) => matchesFilter(item, filter)).length
  );

  const AdminModel = {
    async findOne({ email }) {
      return email === admin.email ? admin : null;
    },
    findById(id) {
      return {
        async select() {
          return id === admin.id ? admin : null;
        }
      };
    }
  };

  return { AdminModel, MemoryItem, records };
}

function matchesFilter(item, filter) {
  for (const [field, condition] of Object.entries(filter)) {
    if (field === '$or') {
      if (!condition.some((clause) => Object.entries(clause).some(([key, regex]) => (
        regex.test(String(item[key] ?? ''))
      )))) return false;
    } else if (condition instanceof RegExp && !condition.test(String(item[field] ?? ''))) {
      return false;
    }
  }
  return true;
}

function createCloudinaryFake() {
  const uploads = [];
  const deleted = [];
  const cloudinary = {
    uploads,
    deleted,
    failNextUpload: false,
    uploader: {
      upload_stream(options, callback) {
        const entry = { options, bytes: 0, publicId: `test-photo-${uploads.length + 1}` };
        uploads.push(entry);
        return new Writable({
          write(chunk, encoding, done) {
            entry.bytes += chunk.length;
            done();
          },
          final(done) {
            if (cloudinary.failNextUpload) {
              cloudinary.failNextUpload = false;
              callback(new Error('Simulated Cloudinary failure'));
            } else {
              callback(null, {
                secure_url: `https://images.example.test/${entry.publicId}.jpg`,
                public_id: entry.publicId
              });
            }
            done();
          }
        });
      },
      async destroy(publicId, options) {
        deleted.push({ publicId, options });
        return { result: 'ok' };
      }
    }
  };
  return cloudinary;
}

async function startApi() {
  const { AdminModel, MemoryItem, records } = createMemoryModels();
  const cloudinary = createCloudinaryFake();
  const jwtSecret = randomBytes(64).toString('hex');
  const authMiddleware = createRequireAuth({
    AdminModel,
    getJwtSecret: () => jwtSecret
  });
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', createAuthRouter({
    AdminModel,
    authMiddleware,
    secureCookies: true,
    getJwtSecret: () => jwtSecret
  }));
  app.use('/api/items', createItemRouter({
    ItemModel: MemoryItem,
    cloudinaryClient: cloudinary,
    authMiddleware
  }));
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    AdminModel,
    MemoryItem,
    cloudinary,
    records,
    jwtSecret,
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    close: () => {
      server.close();
      server.closeAllConnections();
    }
  };
}

async function loginCookie(api) {
  const response = await fetch(`${api.baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: adminEmail, password: adminPassword })
  });
  assert.equal(response.status, 200);
  return response.headers.get('set-cookie').split(';', 1)[0];
}

function itemForm(fields, photo) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    form.append(key, String(value));
  }
  if (photo) {
    form.append('image', new Blob([photo.contents], { type: photo.type }), photo.name);
  }
  return form;
}

test('auth login, cookie, current admin, logout, and no public signup', async () => {
  const api = await startApi();
  try {
    const badLogin = await fetch(`${api.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: 'wrong-password' })
    });
    assert.equal(badLogin.status, 401);

    const login = await fetch(`${api.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: adminEmail.toUpperCase(), password: adminPassword })
    });
    assert.equal(login.status, 200);
    assert.deepEqual((await login.json()).admin, { id: adminId, email: adminEmail });

    const setCookie = login.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Strict/i);
    assert.match(setCookie, /Max-Age=86400/i);
    assert.match(setCookie, /Secure/i);
    const token = setCookie.split(';', 1)[0].slice('token='.length);
    const tokenPayload = jwt.decode(token);
    assert.equal(tokenPayload.exp - tokenPayload.iat, 24 * 60 * 60);
    const cookie = setCookie.split(';', 1)[0];

    const currentAdmin = await fetch(`${api.baseUrl}/api/auth/me`, {
      headers: { cookie }
    });
    assert.equal(currentAdmin.status, 200);
    assert.deepEqual((await currentAdmin.json()).admin, { id: adminId, email: adminEmail });

    const invalidCookie = await fetch(`${api.baseUrl}/api/auth/me`, {
      headers: { cookie: 'token=not-a-valid-jwt' }
    });
    assert.equal(invalidCookie.status, 401);

    const expiredToken = jwt.sign({ sub: adminId }, api.jwtSecret, { expiresIn: -1 });
    const expiredCookie = await fetch(`${api.baseUrl}/api/auth/me`, {
      headers: { cookie: `token=${expiredToken}` }
    });
    assert.equal(expiredCookie.status, 401);

    const logout = await fetch(`${api.baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie'), /token=;/);

    const signup = await fetch(`${api.baseUrl}/api/auth/register`, { method: 'POST' });
    assert.equal(signup.status, 404);
  } finally {
    await api.close();
  }
});

test('login rejects invalid input and rate-limits attempts', async () => {
  const api = await startApi();
  try {
    const malformed = await fetch(`${api.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: '', password: '' })
    });
    assert.equal(malformed.status, 400);

    const unexpected = await fetch(`${api.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: 'x', role: 'admin' })
    });
    assert.equal(unexpected.status, 400);

    let lastResponse;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      lastResponse = await fetch(`${api.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '198.51.100.10'
        },
        body: JSON.stringify({ email: 'unknown@example.test', password: 'wrong' })
      });
    }
    assert.equal(lastResponse.status, 429);

    const separateClient = await fetch(`${api.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '198.51.100.11'
      },
      body: JSON.stringify({ email: 'unknown@example.test', password: 'wrong' })
    });
    assert.equal(separateClient.status, 401);
  } finally {
    await api.close();
  }
});

test('all admin endpoints reject requests without a valid login', async () => {
  const api = await startApi();
  try {
    const requests = [
      ['GET', '/api/auth/me'],
      ['POST', '/api/items'],
      ['PUT', `/api/items/${itemId}`],
      ['DELETE', `/api/items/${itemId}`]
    ];
    for (const [method, path] of requests) {
      const response = await fetch(`${api.baseUrl}${path}`, { method });
      assert.equal(response.status, 401, `${method} ${path}`);
    }

    const invalidPhoto = new FormData();
    invalidPhoto.append('image', new Blob(['not a supported image'], { type: 'image/gif' }), 'bad.gif');
    const uploadWithoutLogin = await fetch(`${api.baseUrl}/api/items`, {
      method: 'POST',
      body: invalidPhoto
    });
    assert.equal(uploadWithoutLogin.status, 401);
  } finally {
    await api.close();
  }
});

test('public item list supports search, category, pagination, and safe regex text', async () => {
  const api = await startApi();
  try {
    const first = new api.MemoryItem({
      name: 'Impact Drill',
      category: 'Tools',
      brand: 'Acme',
      description: 'Cordless driver',
      price: 42,
      image: { url: 'https://images.example.test/1.jpg', publicId: 'seed-1' }
    });
    const second = new api.MemoryItem({
      name: 'Drill Press',
      category: 'Tools',
      brand: 'Acme',
      description: 'Bench tool',
      price: 99,
      image: { url: 'https://images.example.test/2.jpg', publicId: 'seed-2' }
    });
    const third = new api.MemoryItem({
      name: 'Hex Bolt',
      category: 'Fasteners',
      brand: 'FixIt',
      description: 'Steel',
      price: 1,
      image: { url: 'https://images.example.test/3.jpg', publicId: 'seed-3' }
    });
    await first.save();
    await second.save();
    await third.save();

    const list = await fetch(`${api.baseUrl}/api/items?search=drill&category=Tools&page=1&limit=1`);
    assert.equal(list.status, 200);
    const result = await list.json();
    assert.equal(result.pagination.total, 2);
    assert.equal(result.pagination.pages, 2);
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].name, 'Drill Press');

    const escapedSearch = await fetch(`${api.baseUrl}/api/items?search=%5B`);
    assert.equal(escapedSearch.status, 200);
    assert.equal((await escapedSearch.json()).items.length, 0);

    const badPage = await fetch(`${api.baseUrl}/api/items?page=0`);
    assert.equal(badPage.status, 400);
    const unexpectedQuery = await fetch(`${api.baseUrl}/api/items?sort=price`);
    assert.equal(unexpectedQuery.status, 400);
  } finally {
    await api.close();
  }
});

test('public item detail returns item, 400 for invalid IDs, and 404 when missing', async () => {
  const api = await startApi();
  try {
    const item = new api.MemoryItem({
      name: 'Socket Set',
      category: 'Tools',
      image: { url: 'https://images.example.test/socket.jpg', publicId: 'socket' }
    });
    await item.save();

    const found = await fetch(`${api.baseUrl}/api/items/${item.id}`);
    assert.equal(found.status, 200);
    assert.equal((await found.json()).item.name, 'Socket Set');

    const invalid = await fetch(`${api.baseUrl}/api/items/not-an-id`);
    assert.equal(invalid.status, 400);
    const missing = await fetch(`${api.baseUrl}/api/items/000000000000000000000000`);
    assert.equal(missing.status, 404);
  } finally {
    await api.close();
  }
});

test('admin can create, update, replace photo, and delete an item', async () => {
  const api = await startApi();
  try {
    const cookie = await loginCookie(api);
    const missingPhoto = await fetch(`${api.baseUrl}/api/items`, {
      method: 'POST',
      headers: { cookie },
      body: itemForm({ name: 'Test Drill', category: 'Tools' })
    });
    assert.equal(missingPhoto.status, 400);

    const createdResponse = await fetch(`${api.baseUrl}/api/items`, {
      method: 'POST',
      headers: { cookie },
      body: itemForm({
        name: 'Test Drill',
        category: 'Tools',
        price: 42.5,
        inStock: false
      }, { name: 'drill.jpg', type: 'image/jpeg', contents: 'fake image bytes' })
    });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).item;
    assert.equal(created.price, 42.5);
    assert.equal(created.inStock, false);
    assert.equal(created.image.url, 'https://images.example.test/test-photo-1.jpg');
    assert.equal(created.image.publicId, 'test-photo-1');
    assert.equal(api.cloudinary.uploads[0].options.folder, 'hardware-shop');
    assert.equal(api.cloudinary.uploads[0].options.resource_type, 'image');
    assert.ok(api.cloudinary.uploads[0].bytes > 0);

    const fieldUpdate = await fetch(`${api.baseUrl}/api/items/${created.id}`, {
      method: 'PUT',
      headers: { cookie },
      body: itemForm({ name: 'Updated Test Drill' })
    });
    assert.equal(fieldUpdate.status, 200);
    assert.equal((await fieldUpdate.json()).item.name, 'Updated Test Drill');
    assert.equal(api.cloudinary.deleted.length, 0);

    const photoUpdate = await fetch(`${api.baseUrl}/api/items/${created.id}`, {
      method: 'PUT',
      headers: { cookie },
      body: itemForm({}, { name: 'replacement.webp', type: 'image/webp', contents: 'replacement' })
    });
    assert.equal(photoUpdate.status, 200);
    assert.equal((await photoUpdate.json()).item.image.publicId, 'test-photo-2');
    assert.equal(api.cloudinary.deleted[0].publicId, 'test-photo-1');

    const deleted = await fetch(`${api.baseUrl}/api/items/${created.id}`, {
      method: 'DELETE',
      headers: { cookie }
    });
    assert.equal(deleted.status, 200);
    assert.equal((await deleted.json()).message, 'Item deleted');
    assert.equal(api.cloudinary.deleted[1].publicId, 'test-photo-2');
    assert.equal(api.records.has(created.id), false);

    const missing = await fetch(`${api.baseUrl}/api/items/${created.id}`, {
      method: 'PUT',
      headers: { cookie },
      body: itemForm({ name: 'Missing item' })
    });
    assert.equal(missing.status, 404);
  } finally {
    await api.close();
  }
});

test('item writes reject unsupported files and clean uploads after a failed save', async () => {
  const api = await startApi();
  try {
    const cookie = await loginCookie(api);
    const wrongField = new FormData();
    wrongField.append('name', 'Wrong field');
    wrongField.append('category', 'Tools');
    wrongField.append('photo', new Blob(['image'], { type: 'image/jpeg' }), 'item.jpg');
    const wrongFieldResponse = await fetch(`${api.baseUrl}/api/items`, {
      method: 'POST',
      headers: { cookie },
      body: wrongField
    });
    assert.equal(wrongFieldResponse.status, 400);
    assert.equal(api.cloudinary.uploads.length, 0);

    const unsupported = await fetch(`${api.baseUrl}/api/items`, {
      method: 'POST',
      headers: { cookie },
      body: itemForm({ name: 'Bad file', category: 'Tools' }, {
        name: 'bad.gif',
        type: 'image/gif',
        contents: 'not supported'
      })
    });
    assert.equal(unsupported.status, 400);
    assert.equal(api.cloudinary.uploads.length, 0);

    const tooLarge = await fetch(`${api.baseUrl}/api/items`, {
      method: 'POST',
      headers: { cookie },
      body: itemForm({ name: 'Large file', category: 'Tools' }, {
        name: 'large.jpg',
        type: 'image/jpeg',
        contents: Buffer.alloc(5 * 1024 * 1024 + 1)
      })
    });
    assert.equal(tooLarge.status, 400);
    assert.equal(api.cloudinary.uploads.length, 0);

    api.MemoryItem.failNextSave = true;
    const failedSave = await fetch(`${api.baseUrl}/api/items`, {
      method: 'POST',
      headers: { cookie },
      body: itemForm({ name: 'Save failure', category: 'Tools' }, {
        name: 'save-failure.png',
        type: 'image/png',
        contents: 'image for failed save'
      })
    });
    assert.equal(failedSave.status, 500);
    assert.deepEqual(
      api.cloudinary.deleted.map((entry) => entry.publicId),
      ['test-photo-1']
    );
    assert.equal(api.records.size, 0);

    const existing = new api.MemoryItem({
      name: 'Existing item',
      category: 'Tools',
      image: { url: 'https://images.example.test/existing.jpg', publicId: 'existing-photo' }
    });
    await existing.save();
    api.MemoryItem.failNextSave = true;
    const failedUpdate = await fetch(`${api.baseUrl}/api/items/${existing.id}`, {
      method: 'PUT',
      headers: { cookie },
      body: itemForm({ name: 'Changed item' }, {
        name: 'update-failure.jpg',
        type: 'image/jpeg',
        contents: 'image for failed update'
      })
    });
    assert.equal(failedUpdate.status, 500);
    assert.equal(api.records.get(existing.id).image.publicId, 'existing-photo');
    assert.deepEqual(
      api.cloudinary.deleted.map((entry) => entry.publicId),
      ['test-photo-1', 'test-photo-2']
    );
  } finally {
    await api.close();
  }
});

test('item writes reject invalid fields and handle upload failure', async () => {
  const api = await startApi();
  try {
    const cookie = await loginCookie(api);
    const invalidFields = await fetch(`${api.baseUrl}/api/items`, {
      method: 'POST',
      headers: { cookie },
      body: itemForm({
        name: 'Invalid price',
        category: 'Tools',
        price: '-1'
      }, { name: 'item.jpg', type: 'image/jpeg', contents: 'image' })
    });
    assert.equal(invalidFields.status, 400);
    assert.equal(api.cloudinary.uploads.length, 0);

    api.cloudinary.failNextUpload = true;
    const failedUpload = await fetch(`${api.baseUrl}/api/items`, {
      method: 'POST',
      headers: { cookie },
      body: itemForm({ name: 'Upload failure', category: 'Tools' }, {
        name: 'upload-failure.jpg',
        type: 'image/jpeg',
        contents: 'image'
      })
    });
    assert.equal(failedUpload.status, 502);
    assert.equal(api.records.size, 0);
  } finally {
    await api.close();
  }
});
