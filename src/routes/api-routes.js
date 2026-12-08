import { Router } from 'express';
import { trainsApi } from '../controllers/trains.js';
import { createTrip, deleteTrip, getTripById, getAllTrips, updateTrip } from '../controllers/trips.js';
import { getSchedulesForTrip, getSchedulesForTripAndMonth } from '../controllers/schedules.js';
import { getMyBookings, getAllBookings, processBookingRequest } from '../controllers/bookings.js';
import { deleteUser, listUsers, updateUser } from '../controllers/users.js';
import { requireApiLogin, requireApiRole } from '../middleware/auth.js';

const router = Router();

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: List users visible to the authenticated user
 *     description: Administrators receive all users. Other users receive only their own record. Password hashes are never returned.
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: An array of safe user profiles
 *       401:
 *         description: Authentication required
 *       500:
 *         description: Unexpected server or database error
 */
router.get('/api/users', requireApiLogin, listUsers);

/**
 * @swagger
 * /api/users/{id}:
 *   patch:
 *     summary: Update a user's profile
 *     description: Users may update their own profile; administrators may update any user's profile. Role and password fields cannot be changed through this endpoint.
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               username:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Updated user profile
 *       400:
 *         description: Invalid ID or profile fields
 *       401:
 *         description: Authentication required
 *       403:
 *         description: User may update only their own profile
 *       404:
 *         description: User not found
 *       409:
 *         description: Username or email is already in use
 *       500:
 *         description: Unexpected server or database error
 *   delete:
 *     summary: Delete a user
 *     description: Users may delete their own account; administrators may delete any account.
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: User deleted
 *       400:
 *         description: Invalid user ID
 *       401:
 *         description: Authentication required
 *       403:
 *         description: User may delete only their own account
 *       404:
 *         description: User not found
 *       500:
 *         description: Unexpected server or database error
 */
router.patch('/api/users/:id', requireApiLogin, updateUser);
router.delete('/api/users/:id', requireApiLogin, deleteUser);

/**
 * @swagger
 * /api/trains:
 *   get:
 *     summary: Retrieve all trains
 *     tags:
 *       - Trains
 *     responses:
 *       200:
 *         description: An object containing an array of train records
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 trains:
 *                   type: array
 *                   items:
 *                     type: object
 *       500:
 *         description: Unexpected server or database error
 */
router.get('/api/trains', trainsApi);

/**
 * @swagger
 * /api/trips:
 *   get:
 *     summary: Retrieve paginated, searchable, and filtered trips
 *     tags:
 *       - Trips
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: string
 *         description: Positive integer page number; default is 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: string
 *         description: Positive integer result limit; default is 10 and maximum is 50
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *         description: Allowed values are name, region, bestSeason, or createdAt
 *       - in: query
 *         name: order
 *         schema:
 *           type: string
 *         description: Allowed values are asc or desc
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *           maxLength: 100
 *         description: Search text matched against trip names and descriptions
 *       - in: query
 *         name: region
 *         schema:
 *           type: string
 *         description: Allowed values are all, central, northern, kansai, or hokkaido
 *       - in: query
 *         name: season
 *         schema:
 *           type: string
 *         description: Allowed values are all, spring, summer, autumn, or winter
 *     responses:
 *       200:
 *         description: Paginated trip data and pagination metadata
 *       400:
 *         description: Invalid pagination, sorting, search, or filter values
 *       401:
 *         description: Authentication required
 *       500:
 *         description: Unexpected server or database error
 */
router.get('/api/trips', requireApiLogin, getAllTrips);

/**
 * @swagger
 * /api/trips/{id}:
 *   get:
 *     summary: Retrieve a trip by ID
 *     tags:
 *       - Trips
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: The matching trip record
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Trip not found
 *       500:
 *         description: Unexpected server or database error
 */
router.get('/api/trips/:id', requireApiLogin, getTripById);

/**
 * @swagger
 * /api/trips/{id}/schedules:
 *   get:
 *     summary: Retrieve schedules for a trip
 *     description: Returns all schedules for the trip when month is omitted, or schedules applicable to the specified month when called as /api/trips/{id}/schedules?month={month}.
 *     tags:
 *       - Schedules
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: month
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 12
 *     responses:
 *       200:
 *         description: An array of schedule records
 *       400:
 *         description: Invalid month value
 *       401:
 *         description: Authentication required
 *       404:
 *         description: No schedules found for the trip or month
 *       500:
 *         description: Unexpected server or database error
 */
router.get('/api/trips/:id/schedules', requireApiLogin, (req, res) => {
  if (req.query.month !== undefined) {
    return getSchedulesForTripAndMonth(req, res);
  }
  return getSchedulesForTrip(req, res);
});

/**
 * @swagger
 * /api/bookings:
 *   get:
 *     summary: Retrieve all bookings
 *     tags:
 *       - Bookings
 *     responses:
 *       200:
 *         description: An array of booking records
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Administrator role required
 *       500:
 *         description: Unexpected server or database error
 *   post:
 *     summary: Create a booking
 *     tags:
 *       - Bookings
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - scheduleId
 *               - tripId
 *               - ticketClass
 *               - selectedDay
 *               - passengers
 *             properties:
 *               scheduleId:
 *                 type: integer
 *               tripId:
 *                 type: string
 *               ticketClass:
 *                 type: string
 *               selectedDay:
 *                 type: string
 *               passengers:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 8
 *                 items:
 *                   type: object
 *                   required: [firstName, lastName, email, phone]
 *                   properties:
 *                     firstName:
 *                       type: string
 *                     lastName:
 *                       type: string
 *                     email:
 *                       type: string
 *                       format: email
 *                     phone:
 *                       type: string
 *     responses:
 *       201:
 *         description: Booking created
 *       400:
 *         description: Invalid booking data or references
 *       500:
 *         description: Unexpected server or database error
 */
router.get('/api/bookings', requireApiRole('admin'), getAllBookings);
router.post('/api/bookings', processBookingRequest);

/**
 * @swagger
 * /api/bookings/mine:
 *   get:
 *     summary: Retrieve bookings containing the authenticated user's passenger email
 *     tags:
 *       - Bookings
 *     responses:
 *       200:
 *         description: The authenticated user's bookings
 *       401:
 *         description: Authentication required
 *       500:
 *         description: Unexpected server or database error
 */
router.get('/api/bookings/mine', requireApiLogin, getMyBookings);

/**
 * @swagger
 * /api/trips:
 *   post:
 *     summary: Create a new trip
 *     description: Only administrators can create trips.
 *     tags:
 *       - Trips
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - region
 *               - bestSeason
 *               - description
 *             properties:
 *               name:
 *                 type: string
 *               region:
 *                 type: string
 *               bestSeason:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Trip created
 *       400:
 *         description: Invalid trip data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Administrator role required
 *       500:
 *         description: Unexpected server or database error
 *   patch:
 *     summary: Update an existing trip
 *     description: Only administrators can update trips.
 *     tags:
 *       - Trips
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               region:
 *                 type: string
 *               bestSeason:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Trip updated
 *       400:
 *         description: Invalid ID or trip data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Administrator role required
 *       404:
 *         description: Trip not found
 *       500:
 *         description: Unexpected server or database error
 *   delete:
 *     summary: Delete a trip
 *     description: Only administrators can delete trips.
 *     tags:
 *       - Trips
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Trip deleted
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Administrator role required
 *       404:
 *         description: Trip not found
 *       500:
 *         description: Unexpected server or database error
 */
router.post('/api/trips', requireApiRole('admin'), createTrip);
router.patch('/api/trips/:id', requireApiRole('admin'), updateTrip);
router.delete('/api/trips/:id', requireApiRole('admin'), deleteTrip);

export default router;
