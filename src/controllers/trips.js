import {
  getTripById as findTripById,
  getPaginatedTrips as findPaginatedTrips
} from '../models/trips.js';

const allowedSortFields = ['name', 'region', 'bestSeason', 'createdAt'];

const parsePositiveInteger = (value, defaultValue) => {
  if (value === undefined) return defaultValue;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
};

export async function getTripById(req, res) {
  try {
    const trip = await findTripById(req.params.id);

    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    return res.status(200).json(trip);
  } catch (error) {
    console.error('Error fetching trip:', error);
    return res.status(500).json({ error: 'Failed to fetch trip' });
  }
}

export async function getAllTrips(req, res) {
  try {
    const page = parsePositiveInteger(req.query.page, 1);
    const requestedLimit = parsePositiveInteger(req.query.limit, 10);

    if (!page || !requestedLimit || requestedLimit > 50) {
      return res.status(400).json({
        errors: [{ field: 'pagination', message: 'page and limit must be positive integers. Maximum limit is 50.' }]
      });
    }

    const sort = req.query.sort || 'name';
    if (!allowedSortFields.includes(sort)) {
      return res.status(400).json({
        errors: [{ field: 'sort', message: 'sort is not supported.' }]
      });
    }

    const order = req.query.order || 'asc';
    if (!['asc', 'desc'].includes(order)) {
      return res.status(400).json({
        errors: [{ field: 'order', message: 'order must be asc or desc.' }]
      });
    }

    const filter = {};

    const limit = requestedLimit;
    const sortDirection = order === 'desc' ? -1 : 1;
    const { trips, totalItems } = await findPaginatedTrips({
      filter,
      page,
      limit,
      sort,
      order: sortDirection
    });

    const totalPages = Math.ceil(totalItems / limit);

    return res.status(200).json({
      data: trips,
      query: {
        sort,
        order
      },
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page * limit < totalItems,
        hasPreviousPage: page > 1
      }
    });
  } catch (error) {
    console.error('Error fetching trips:', error);
    return res.status(500).json({ error: 'Failed to fetch trips' });
  }
}

export async function renderTripsList(req, res) {
  return res.render('trips/list', {
    title: 'Scenic Train Trips'
  });
}

export async function renderTripDetails(req, res, next) {
  try {
    const details = await findTripById(req.params.tripId);

    if (!details) {
      const error = new Error('Trip Not Found');
      error.status = 404;
      throw error;
    }

    return res.render('trips/details', {
      title: 'Trip Details',
      details
    });
  } catch (error) {
    return next(error);
  }
}
