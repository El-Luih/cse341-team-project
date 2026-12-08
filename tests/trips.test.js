import { describe, expect, test } from 'vitest';
import bcrypt from 'bcrypt';
import request from 'supertest';
import app from '../app.js';
import Role from '../src/models/schemas/roles.js';
import User from '../src/models/schemas/users.js';
import Trip from '../src/models/schemas/trips.js';

const password = 'password123';

const createAccountAgent = async (roleName, overrides = {}) => {
  const role = await Role.findOne({ name: roleName });
  const suffix = roleName === 'admin' ? 'admin' : 'customer';
  const email = overrides.email || `trip-api-${suffix}@example.com`;
  await User.create({
    name: overrides.name || `Trip API ${suffix}`,
    username: overrides.username || `trip-api-${suffix}`,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role: role._id
  });
  const agent = request.agent(app);
  await agent.post('/login').send({ email, password });
  return agent;
};

describe('Trips API', () => {
  test('GET /api/trips returns status 200 with paginated data', async () => {
    const agent = await createAccountAgent('customer');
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
    const agent = await createAccountAgent('customer');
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
    const agent = await createAccountAgent('customer');

    const invalidPage = await agent.get('/api/trips?page=0');
    const excessiveLimit = await agent.get('/api/trips?limit=100');
    const invalidSort = await agent.get('/api/trips?sort=password');

    expect(invalidPage.status).toBe(400);
    expect(excessiveLimit.status).toBe(400);
    expect(invalidSort.status).toBe(400);
  });

  test('GET /api/trips/:id returns the matching trip', async () => {
    const agent = await createAccountAgent('customer');
    const response = await agent.get('/api/trips/alpine-panorama');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      id: 'alpine-panorama',
      name: 'Alpine Panorama Express'
    }));
  });

  test('GET /api/trips/:id returns 404 for a missing trip', async () => {
    const agent = await createAccountAgent('customer');
    const response = await agent.get('/api/trips/not-a-real-trip');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Trip not found' });
  });

  test('GET /trips renders the hydrated list page', async () => {
    const agent = await createAccountAgent('customer');
    const response = await agent.get('/trips');

    expect(response.status).toBe(200);
    expect(response.text).toContain('id="trips-list"');
    expect(response.text).not.toContain('Alpine Panorama Express');
  });

  test('GET /trips/:tripId renders trip details', async () => {
    const agent = await createAccountAgent('customer');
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
    const agent = await createAccountAgent('customer');
    const response = await agent.get('/api/trips?region=central&season=autumn');

    expect(response.status).toBe(200);
    expect(response.body.data.length).toBeGreaterThan(0);
    expect(response.body.data.every((trip) => trip.region === 'central')).toBe(true);
    expect(response.body.data.every((trip) => trip.bestSeason === 'autumn')).toBe(true);
  });

  test('GET /api/trips searches trip names and descriptions', async () => {
    const agent = await createAccountAgent('customer');
    const response = await agent.get('/api/trips?q=coastline');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe('coastal-breeze');
  });

  test('GET /api/trips combines filters with pagination', async () => {
    const agent = await createAccountAgent('customer');
    const response = await agent.get('/api/trips?region=kansai&season=autumn&page=1&limit=10');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].id).toBe('romantic-gorge');
    expect(response.body.pagination.totalItems).toBeGreaterThanOrEqual(1);
  });

  test('GET /api/trips returns empty data for no filter matches', async () => {
    const agent = await createAccountAgent('customer');
    const response = await agent.get('/api/trips?q=not-a-real-trip');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination.totalItems).toBe(0);
    expect(response.body.pagination.totalPages).toBe(0);
  });

  test('GET /api/trips rejects invalid filter values', async () => {
    const agent = await createAccountAgent('customer');

    const invalidRegion = await agent.get('/api/trips?region=invalid');
    const invalidSeason = await agent.get('/api/trips?season=invalid');

    expect(invalidRegion.status).toBe(400);
    expect(invalidSeason.status).toBe(400);
  });

  test('POST /api/trips allows administrators to create a trip saved in MongoDB', async () => {
    const agent = await createAccountAgent('admin');
    const tripData = {
      id: 'test-mountain-line',
      name: 'Test Mountain Line',
      description: 'A test mountain journey through scenic valleys.',
      region: 'central',
      startStation: 'nagoya',
      endStation: 'toyama',
      duration: '3 hours',
      distance: 120,
      highlights: ['Mountain views'],
      bestSeason: 'summer',
      operatingMonths: [5, 6, 7, 8]
    };

    const response = await agent.post('/api/trips').send(tripData);

    expect(response.status).toBe(201);
    expect(response.body).toEqual(expect.objectContaining({
      id: tripData.id,
      name: tripData.name,
      region: tripData.region,
      bestSeason: tripData.bestSeason
    }));

    const savedTrip = await Trip.findOne({ id: tripData.id }).lean();
    expect(savedTrip).not.toBeNull();
    expect(savedTrip.description).toBe(tripData.description);
  });

  test('PATCH /api/trips/:id allows administrators to update a seeded trip in MongoDB', async () => {
    const agent = await createAccountAgent('admin');

    const response = await agent.patch('/api/trips/alpine-panorama').send({
      name: 'Alpine Panorama Updated',
      description: 'Updated panoramic alpine journey.'
    });

    expect(response.status).toBe(200);
    expect(response.body.name).toBe('Alpine Panorama Updated');

    const savedTrip = await Trip.findOne({ id: 'alpine-panorama' }).lean();
    expect(savedTrip.name).toBe('Alpine Panorama Updated');
    expect(savedTrip.description).toBe('Updated panoramic alpine journey.');
  });

  test('DELETE /api/trips/:id allows administrators to delete a seeded trip from MongoDB', async () => {
    const agent = await createAccountAgent('admin');

    const response = await agent.delete('/api/trips/alpine-panorama');

    expect(response.status).toBe(204);
    expect(await Trip.findOne({ id: 'alpine-panorama' })).toBeNull();
  });

  test('POST, PATCH, and DELETE /api/trips reject anonymous users', async () => {
    const createResponse = await request(app).post('/api/trips').send({ name: 'Anonymous Trip' });
    const updateResponse = await request(app).patch('/api/trips/alpine-panorama').send({ name: 'Denied Update' });
    const deleteResponse = await request(app).delete('/api/trips/alpine-panorama');

    expect(createResponse.status).toBe(401);
    expect(updateResponse.status).toBe(401);
    expect(deleteResponse.status).toBe(401);
  });

  test('POST, PATCH, and DELETE /api/trips reject authenticated customers', async () => {
    const agent = await createAccountAgent('customer');

    const createResponse = await agent.post('/api/trips').send({ name: 'Customer Trip' });
    const updateResponse = await agent.patch('/api/trips/alpine-panorama').send({ name: 'Denied Update' });
    const deleteResponse = await agent.delete('/api/trips/alpine-panorama');

    expect(createResponse.status).toBe(403);
    expect(updateResponse.status).toBe(403);
    expect(deleteResponse.status).toBe(403);
  });
});
