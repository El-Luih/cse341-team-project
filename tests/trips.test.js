import { describe, expect, test } from 'vitest';
import bcrypt from 'bcrypt';
import request from 'supertest';
import app from '../app.js';
import Role from '../src/models/schemas/roles.js';
import User from '../src/models/schemas/users.js';

const createCustomerAgent = async () => {
  const role = await Role.findOne({ name: 'customer' });
  await User.create({
    name: 'Trip API Customer',
    username: 'trip-api-customer',
    email: 'trip-api-customer@example.com',
    passwordHash: await bcrypt.hash('password123', 12),
    role: role._id
  });
  const agent = request.agent(app);
  await agent.post('/login').send({
    email: 'trip-api-customer@example.com',
    password: 'password123'
  });
  return agent;
};

describe('Trips API', () => {
  test('GET /api/trips returns status 200 and an array', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.data).toBeInstanceOf(Array);
    expect(response.body.data).toHaveLength(6);
    expect(response.body.pagination).toEqual(expect.objectContaining({
      page: 1,
      limit: 10,
      totalItems: 6,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false
    }));
  });

  test('GET /api/trips paginates in result sets of 10', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips?limit=10&page=1');

    expect(response.body.data).toHaveLength(6);
    expect(response.body.pagination.totalItems).toBe(6);
  });

  test('GET /api/trips filters by region and season', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips?region=central&season=autumn');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data.every((trip) => trip.region === 'central')).toBe(true);
    expect(response.body.data.every((trip) => trip.bestSeason === 'autumn')).toBe(true);
  });

  test('GET /api/trips searches names and descriptions', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips?q=coastline');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe('coastal-breeze');
  });

  test('GET /api/trips returns 200 with empty data for no matches', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips?q=not-a-real-trip');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination.totalItems).toBe(0);
    expect(response.body.pagination.totalPages).toBe(0);
  });

  test('GET /api/trips rejects invalid pagination and filter values', async () => {
    const agent = await createCustomerAgent();

    const invalidPage = await agent.get('/api/trips?page=0');
    const excessiveLimit = await agent.get('/api/trips?limit=100');
    const invalidRegion = await agent.get('/api/trips?region=invalid');

    expect(invalidPage.status).toBe(400);
    expect(excessiveLimit.status).toBe(400);
    expect(invalidRegion.status).toBe(400);
  });

  test('GET /api/trips/:id returns the matching trip', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips/alpine-panorama');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      id: 'alpine-panorama',
      name: 'Alpine Panorama Express'
    }));
  });

  test('GET /api/trips/:id returns 404 for a missing trip', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips/not-a-real-trip');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Trip not found' });
  });

  test('GET /trips renders the hydrated list page', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/trips');

    expect(response.status).toBe(200);
    expect(response.text).toContain('id="trips-list"');
    expect(response.text).not.toContain('Alpine Panorama Express');
  });

  test('GET /trips/:tripId renders trip details', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/trips/alpine-panorama');

    expect(response.status).toBe(200);
    expect(response.text).toContain('Alpine Panorama Express');
  });

  test('trip APIs return 401 when unauthenticated', async () => {
    const allTrips = await request(app).get('/api/trips');
    const oneTrip = await request(app).get('/api/trips/alpine-panorama');

    expect(allTrips.status).toBe(401);
    expect(allTrips.body).toEqual({ error: 'Authentication required' });
    expect(oneTrip.status).toBe(401);
    expect(oneTrip.body).toEqual({ error: 'Authentication required' });
  });
});
