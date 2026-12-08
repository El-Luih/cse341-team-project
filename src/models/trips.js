import Trip from './schemas/trips.js';

export async function getTripById(id) {
  return Trip.findOne({ id }).lean();
}

export async function getPaginatedTrips({ filter = {}, page, limit, sort, order }) {
  const skip = (page - 1) * limit;

  const [trips, totalItems] = await Promise.all([
    Trip.find(filter)
      .sort({ [sort]: order })
      .skip(skip)
      .limit(limit)
      .lean(),
    Trip.countDocuments(filter)
  ]);

  return { trips, totalItems };
}

export async function getAllTrips() {
  return Trip.find({}).lean();
}

export async function createTrip(tripData) {
  const trip = await Trip.create(tripData);
  return trip.toObject();
}

export async function updateTrip(id, updates) {
  return Trip.findOneAndUpdate(
    { id },
    { $set: updates },
    { new: true, runValidators: true }
  ).lean();
}

export async function deleteTrip(id) {
  return Trip.findOneAndDelete({ id }).lean();
}
