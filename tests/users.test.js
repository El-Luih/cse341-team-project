import bcrypt from 'bcrypt';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import app from '../app.js';
import Role from '../src/models/schemas/roles.js';
import User from '../src/models/schemas/users.js';

const password = 'password123';

const createUser = async (overrides = {}) => {
  const role = await Role.findOne({ name: overrides.roleName || 'customer' });
  return User.create({
    name: overrides.name || 'Test User',
    username: overrides.username || 'test-user',
    email: overrides.email || 'test-user@example.com',
    passwordHash: await bcrypt.hash(password, 12),
    role: role._id
  });
};

const login = async (email) => {
  const agent = request.agent(app);
  const response = await agent.post('/login').send({ email, password });
  expect(response.status).toBe(302);
  return agent;
};

describe('User management', () => {
  test('the users page requires authentication', async () => {
    const response = await request(app).get('/users-admin');

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/login');
  });

  test('customers can open the users page and see only themselves from the API', async () => {
    const customer = await createUser();
    await createUser({
      name: 'Other Customer',
      username: 'other-customer',
      email: 'other-customer@example.com'
    });
    const agent = await login(customer.email);

    const page = await agent.get('/users-admin');
    expect(page.status).toBe(200);
    expect(page.text).toContain('My Account');

    const response = await agent.get('/api/users');
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].email).toBe(customer.email);
    expect(response.body[0]).not.toHaveProperty('passwordHash');
  });

  test('admins can list all users and update or delete another user', async () => {
    const admin = await createUser({
      name: 'Test Admin',
      username: 'test-admin',
      email: 'test-admin@example.com',
      roleName: 'admin'
    });
    const customer = await createUser();
    const agent = await login(admin.email);

    const list = await agent.get('/api/users');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(2);

    const update = await agent.patch(`/api/users/${customer._id}`).send({
      name: 'Updated Customer',
      username: 'updated-customer',
      email: 'updated-customer@example.com'
    });
    expect(update.status).toBe(200);
    expect(update.body.name).toBe('Updated Customer');

    const deletion = await agent.delete(`/api/users/${customer._id}`);
    expect(deletion.status).toBe(204);
    expect(await User.findById(customer._id)).toBeNull();
  });

  test('customers cannot update or delete another user', async () => {
    const customer = await createUser();
    const other = await createUser({
      name: 'Other Customer',
      username: 'other-customer',
      email: 'other-customer@example.com'
    });
    const agent = await login(customer.email);

    const update = await agent.patch(`/api/users/${other._id}`).send({ name: 'Forbidden' });
    expect(update.status).toBe(403);

    const deletion = await agent.delete(`/api/users/${other._id}`);
    expect(deletion.status).toBe(403);
  });

  test('a customer can update or delete their own account', async () => {
    const customer = await createUser();

    const updateAgent = await login(customer.email);
    const update = await updateAgent.patch(`/api/users/${customer._id}`).send({
      name: 'Updated Self'
    });
    expect(update.status).toBe(200);
    expect(update.body.name).toBe('Updated Self');

    const deleteAgent = await login(customer.email);
    const deletion = await deleteAgent.delete(`/api/users/${customer._id}`);
    expect(deletion.status).toBe(204);
    expect(await User.findById(customer._id)).toBeNull();
  });
});
