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
  test('GET /api/trips returns status 200 with paginated data', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.data).toBeInstanceOf(Array);
    expect(response.body.data).toHaveLength(10);
    expect(response.body.pagination).toEqual(expect.objectContaining({
      page: 1,
      limit: 10,
      totalItems: 20,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false
    }));
  });

  test('GET /api/trips paginates in result sets of 10', async () => {
    const agent = await createCustomerAgent();
    const firstPage = await agent.get('/api/trips?limit=10&page=1');
    const secondPage = await agent.get('/api/trips?limit=10&page=2');

    expect(firstPage.status).toBe(200);
    expect(firstPage.body.data).toHaveLength(10);
    expect(firstPage.body.pagination.limit).toBe(10);
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.data).toHaveLength(10);
    expect(secondPage.body.pagination.page).toBe(2);
    expect(secondPage.body.pagination.hasPreviousPage).toBe(true);
    expect(secondPage.body.pagination.hasNextPage).toBe(false);
  });

  test('GET /api/trips rejects invalid pagination values', async () => {
    const agent = await createCustomerAgent();

    const invalidPage = await agent.get('/api/trips?page=0');
    const excessiveLimit = await agent.get('/api/trips?limit=100');
    const invalidSort = await agent.get('/api/trips?sort=password');

    expect(invalidPage.status).toBe(400);
    expect(excessiveLimit.status).toBe(400);
    expect(invalidSort.status).toBe(400);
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

  test('GET /api/trips filters by region and season', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips?region=central&season=autumn');

    expect(response.status).toBe(200);
    expect(response.body.data.length).toBeGreaterThan(0);
    expect(response.body.data.every((trip) => trip.region === 'central')).toBe(true);
    expect(response.body.data.every((trip) => trip.bestSeason === 'autumn')).toBe(true);
  });

  test('GET /api/trips searches trip names and descriptions', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips?q=coastline');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe('coastal-breeze');
  });

  test('GET /api/trips combines filters with pagination', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips?region=kansai&season=autumn&page=1&limit=10');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe('romantic-gorge');
    expect(response.body.pagination.totalItems).toBeGreaterThanOrEqual(1);
  });

  test('GET /api/trips returns empty data for no filter matches', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/api/trips?q=not-a-real-trip');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination.totalItems).toBe(0);
    expect(response.body.pagination.totalPages).toBe(0);
  });

  test('GET /api/trips rejects invalid filter values', async () => {
    const agent = await createCustomerAgent();

    const invalidRegion = await agent.get('/api/trips?region=invalid');
    const invalidSeason = await agent.get('/api/trips?season=invalid');

    expect(invalidRegion.status).toBe(400);
    expect(invalidSeason.status).toBe(400);
  });
});
