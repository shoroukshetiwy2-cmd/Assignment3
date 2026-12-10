const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');

const app = express();
const file = path.resolve(process.env.USERS_FILE || path.join(__dirname, 'users.json'));
let lastWrite = Promise.resolve();

app.use(express.json());

async function readStore() {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

// Serialize read-modify-write operations in this server process.
function changeStore(change) {
  const operation = lastWrite.then(async () => {
    const store = await readStore();
    const result = change(store);
    await fs.writeFile(file + '.tmp', JSON.stringify(store, null, 2) + '\n');
    await fs.rename(file + '.tmp', file);
    return result;
  });
  lastWrite = operation.catch(() => {});
  return operation;
}

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

function findById(users, id) {
  if (typeof id === 'number' && Number.isSafeInteger(id)) id = String(id);
  return typeof id === 'string' && /^[1-9]\d*$/.test(id) ? users[id] : undefined;
}

function userFields(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    fail(400, 'Provide a JSON object.');
  }
  const fields = {};
  for (const key of ['name', 'age', 'email']) {
    if (partial && !Object.hasOwn(body, key)) continue;
    const value = body[key];
    if (key === 'age') {
      if (!Number.isSafeInteger(value) || value < 0) fail(400, 'Age must be a nonnegative integer.');
      fields.age = value;
    } else {
      if (typeof value !== 'string' || !value.trim()) fail(400, `Provide a valid ${key}.`);
      fields[key] = value.trim();
    }
  }
  if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    fail(400, 'Provide a valid email.');
  }
  if (!Object.keys(fields).length) fail(400, 'Provide a name, age, or email to update.');
  return fields;
}

function ensureUniqueEmail(users, email, currentId) {
  if (email === undefined) return;
  for (const id in users) {
    const user = users[id];
    if (user.id !== currentId && user.email.toLowerCase() === email.toLowerCase()) {
      fail(409, 'Email already exists.');
    }
  }
}

app.post('/user', async (req, res) => {
  const fields = userFields(req.body);
  const id = await changeStore((store) => {
    ensureUniqueEmail(store.users, fields.email);
    const id = store.nextId++;
    store.users[id] = { id, ...fields };
    return id;
  });
  res.location(`/user/${id}`).status(201).json({ message: 'User added successfully.' });
});

app.patch('/user/:id', async (req, res) => {
  const fields = userFields(req.body, true);
  const message = await changeStore(({ users }) => {
    const user = findById(users, req.params.id);
    if (!user) fail(404, 'User ID not found.');
    ensureUniqueEmail(users, fields.email, user.id);
    Object.assign(user, fields);
    const keys = Object.keys(fields);
    return keys.length === 1 ? `User ${keys[0]} updated successfully.` : 'User updated successfully.';
  });
  res.json({ message });
});

app.delete('/user{/:id}', async (req, res) => {
  const id = req.params.id ?? req.body?.id;
  if (id === undefined) fail(400, 'Provide a user ID.');
  const message = await changeStore(({ users }) => {
    const user = findById(users, id);
    if (!user) fail(404, 'User ID not found.');
    delete users[user.id];
    return 'User deleted successfully.';
  });
  res.json({ message });
});

app.get('/user/getByName', async (req, res) => {
  const { name } = req.query;
  if (typeof name !== 'string' || !name.trim()) fail(400, 'Provide a name.');
  const { users } = await readStore();
  const query = name.trim().toLowerCase();
  for (const id in users) {
    if (users[id].name.toLowerCase() === query) return res.json(users[id]);
  }
  fail(404, 'User name not found.');
});

app.get('/user/filter', async (req, res) => {
  const { minAge } = req.query;
  if (typeof minAge !== 'string' || !/^\d+$/.test(minAge) || !Number.isSafeInteger(Number(minAge))) {
    fail(400, 'minAge must be a nonnegative integer.');
  }
  const { users } = await readStore();
  const matches = {};
  for (const id in users) {
    if (users[id].age >= Number(minAge)) matches[id] = users[id];
  }
  const response = Object.values(matches);
  if (!response.length) fail(404, 'no user found');
  res.json(response);
});

app.get('/user', async (req, res) => {
  const { users } = await readStore();
  res.json(Object.values(users));
});

app.get('/user/:id', async (req, res) => {
  const { users } = await readStore();
  const user = findById(users, req.params.id);
  if (!user) fail(404, 'User not found.');
  res.json(user);
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status >= 400 && error.status < 500) {
    const message = error.type === 'entity.parse.failed' ? 'Invalid JSON.' : error.message;
    return res.status(error.status).json({ message });
  }
  console.error(error);
  res.status(500).json({ message: 'Internal server error.' });
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Users API listening on port ${port}`));
}

module.exports = app;
