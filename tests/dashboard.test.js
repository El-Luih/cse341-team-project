import bcrypt from 'bcrypt';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import app from '../app.js';
import { createBooking } from '../src/models/bookings.js';
import Role from '../src/models/schemas/roles.js';
import User from '../src/models/schemas/users.js';

const createCustomerAgent = async () => {
  const customerRole = await Role.findOne({ name: 'customer' });
  await User.create({
    name: 'Dashboard Customer',
    username: 'dashboard-customer',
    email: 'dashboard@example.com',
    passwordHash: await bcrypt.hash('password123', 12),
    role: customerRole._id
  });

  const agent = request.agent(app);
  await agent.post('/login').send({
    email: 'dashboard@example.com',
    password: 'password123'
  });
  return agent;
};

describe('User dashboard', () => {
  test('dashboard and personal bookings API require login', async () => {
    const dashboardResponse = await request(app).get('/dashboard');
    const bookingsResponse = await request(app).get('/api/bookings/mine');

    expect(dashboardResponse.status).toBe(302);
    expect(dashboardResponse.headers.location).toBe('/login');
    expect(bookingsResponse.status).toBe(401);
    expect(bookingsResponse.body).toEqual({ error: 'Authentication required' });
  });

  test('standard dashboard welcomes the user and includes account destinations', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/dashboard');

    expect(response.status).toBe(200);
    expect(response.text).toContain('Welcome, Dashboard Customer');
    expect(response.text).not.toContain('href="/bookings-admin"');
    expect(response.text).toContain('href="/users-admin">My account</a>');
    expect(response.text).toContain('href="/dashboard">Dashboard</a>');
    expect(response.text).toContain('action="/logout"');
    expect(response.text).not.toContain('href="/login">Log in</a>');
    expect(response.text).not.toContain('href="/register">Register</a>');
  });

  test('personal bookings are matched by passenger email and filter other passenger details', async () => {
    const agent = await createCustomerAgent();
    const ownBooking = await createBooking({
      id: 'JRDASHBOARD1',
      scheduleId: 1,
      tripId: 'alpine-panorama',
      ticketClass: 'standard',
      selectedDay: 'monday',
      passengers: [
        {
          firstName: 'Dashboard',
          lastName: 'Customer',
          email: 'DASHBOARD@example.com',
          phone: '+81 90 0000 0000'
        },
        {
          firstName: 'Other',
          lastName: 'Passenger',
          email: 'other@example.com',
          phone: '+81 90 1111 1111'
        }
      ]
    });
    await createBooking({
      id: 'JRDASHBOARD2',
      scheduleId: 1,
      tripId: 'alpine-panorama',
      ticketClass: 'standard',
      selectedDay: 'tuesday',
      passengers: [{
        firstName: 'Other',
        lastName: 'Customer',
        email: 'another@example.com',
        phone: '+81 90 2222 2222'
      }]
    });

    const response = await agent.get('/api/bookings/mine');

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].id).toBe(ownBooking.id);
    expect(response.body[0].passengers).toEqual([
      {
        firstName: 'Dashboard',
        lastName: 'Customer',
        email: 'dashboard@example.com'
      },
      { firstName: 'Other', lastName: 'Passenger' }
    ]);
    expect(JSON.stringify(response.body)).not.toContain('other@example.com');
    expect(JSON.stringify(response.body)).not.toContain('+81 90 1111 1111');
  });

  test('booking confirmation requires matching passenger email or admin role', async () => {
    const booking = await createBooking({
      id: 'JRDASHBOARD3',
      scheduleId: 1,
      tripId: 'alpine-panorama',
      ticketClass: 'standard',
      selectedDay: 'monday',
      passengers: [{
        firstName: 'Private',
        lastName: 'Passenger',
        email: 'private@example.com',
        phone: '+81 90 3333 3333'
      }]
    });

    const anonymousResponse = await request(app).get(`/trips/bookings/${booking.id}`);
    expect(anonymousResponse.status).toBe(302);
    expect(anonymousResponse.headers.location).toBe('/login');

    const unrelatedCustomer = await createCustomerAgent();
    const forbiddenResponse = await unrelatedCustomer.get(`/trips/bookings/${booking.id}`);
    expect(forbiddenResponse.status).toBe(403);
    expect(forbiddenResponse.text).toContain('Forbidden');
  });

  test('booking confirmation shows the full passenger roster but protects other passengers\' contacts', async () => {
    const agent = await createCustomerAgent();
    const ownBooking = await createBooking({
      id: 'JRDASHBOARD4',
      scheduleId: 1,
      tripId: 'alpine-panorama',
      ticketClass: 'standard',
      selectedDay: 'monday',
      passengers: [{
        firstName: 'Dashboard',
        lastName: 'Customer',
        email: 'DASHBOARD@example.com',
        phone: '+81 90 0000 0000'
      }, {
        firstName: 'Other',
        lastName: 'Passenger',
        email: 'other@example.com',
        phone: '+81 90 1111 1111'
      }]
    });

    const confirmationResponse = await agent.get(`/trips/bookings/${ownBooking.id}`);
    expect(confirmationResponse.status).toBe(200);
    expect(confirmationResponse.text).toContain('dashboard@example.com');
    expect(confirmationResponse.text).toContain('Dashboard Customer');
    expect(confirmationResponse.text).toContain('Other Passenger');
    expect(confirmationResponse.text).not.toContain('other@example.com');
    expect(confirmationResponse.text).not.toContain('+81 90 1111 1111');
  });

  test('booking creator can view confirmation when passenger contact email differs from account email', async () => {
    const agent = await createCustomerAgent();
    const bookingResponse = await agent.post('/api/bookings').send({
      scheduleId: 1,
      tripId: 'alpine-panorama',
      ticketClass: 'standard',
      selectedDay: 'monday',
      passengers: [{
        firstName: 'Family',
        lastName: 'Member',
        email: 'family-member@example.com',
        phone: '+81 90 4444 4444'
      }]
    });

    expect(bookingResponse.status).toBe(201);

    const confirmationResponse = await agent.get(`/trips/bookings/${bookingResponse.body.id}`);
    expect(confirmationResponse.status).toBe(200);
    expect(confirmationResponse.text).toContain(bookingResponse.body.id);
    expect(confirmationResponse.text).toContain('family-member@example.com');
  });

  test('customer can open account management', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.get('/users-admin');

    expect(response.status).toBe(200);
    expect(response.text).toContain('My Account');
  });
});
