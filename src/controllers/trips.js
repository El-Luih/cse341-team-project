import {
  getTripById as findTripById,
  getPaginatedTrips as findPaginatedTrips,
  createTrip as addTrip,
  updateTrip as editTrip,
  deleteTrip as removeTrip
} from '../models/trips.js';

const allowedSortFields = ['name', 'region', 'bestSeason', 'createdAt'];
const allowedRegions = ['central', 'northern', 'kansai', 'hokkaido'];
const allowedSeasons = ['spring', 'summer', 'autumn', 'winter'];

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

    const region = req.query.region && req.query.region !== 'all' ? req.query.region : undefined;
    if (region && !allowedRegions.includes(region)) {
      return res.status(400).json({
        errors: [{ field: 'region', message: 'region is not supported.' }]
      });
    }

    const season = req.query.season && req.query.season !== 'all' ? req.query.season : undefined;
    if (season && !allowedSeasons.includes(season)) {
      return res.status(400).json({
        errors: [{ field: 'season', message: 'season is not supported.' }]
      });
    }

    let searchText = '';
    if (req.query.q !== undefined) {
      if (typeof req.query.q !== 'string') {
        return res.status(400).json({
          errors: [{ field: 'q', message: 'Search text must be a single string.' }]
        });
      }

      searchText = req.query.q.trim();
      if (searchText.length > 100) {
        return res.status(400).json({
          errors: [{ field: 'q', message: 'Search text must be 100 characters or fewer.' }]
        });
      }
    }

    const filter = {};
    if (region) filter.region = region;
    if (season) filter.bestSeason = season;
    if (searchText) filter.$text = { $search: searchText };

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
        q: searchText,
        region: region || 'all',
        season: season || 'all',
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

export async function createTrip(req, res) {
  try {
    const trip = await addTrip(req.body);
    return res.status(201).json(trip);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Trip ID is already in use' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    console.error('Error creating trip:', error);
    return res.status(500).json({ error: 'Failed to create trip' });
  }
}

export async function updateTrip(req, res) {
  try {
    const trip = await editTrip(req.params.id, req.body);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }
    return res.status(200).json(trip);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Trip ID is already in use' });
    }
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ error: error.message });
    }
    console.error('Error updating trip:', error);
    return res.status(500).json({ error: 'Failed to update trip' });
  }
}

export async function deleteTrip(req, res) {
  try {
    const trip = await removeTrip(req.params.id);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }
    return res.status(204).end();
  } catch (error) {
    console.error('Error deleting trip:', error);
    return res.status(500).json({ error: 'Failed to delete trip' });
  }
}
