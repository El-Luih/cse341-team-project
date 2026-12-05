import trips from './seeds/trips.json' with { type: 'json' };
import schedules from './seeds/schedules.json' with { type: 'json' };
import stations from './seeds/stations.json' with { type: 'json' };
import ticketClasses from './seeds/ticket-classes.json' with { type: 'json' };
import trains from './seeds/trains.json' with { type: 'json' };

const starterCollections = [
  ['trips', trips],
  ['schedules', schedules],
  ['stations', stations],
  ['ticketClasses', ticketClasses],
  ['trains', trains]
];

const initializeDatabase = async (db) => {
  if (!db) {
    throw new Error('A database connection is required to initialize data.');
  }

  for (const [collectionName, documents] of starterCollections) {
    const collection = db.collection(collectionName);
    await collection.deleteMany({});
    await collection.insertMany(documents);
  }

  const roles = db.collection('roles');
  for (const name of ['customer', 'admin']) {
    await roles.updateOne(
      { name },
      { $set: { name } },
      { upsert: true }
    );
  }

  const tripsCollection = db.collection('trips');
  const tripIndexes = await tripsCollection.indexes();
  for (const index of tripIndexes) {
    const isNameDescriptionTextIndex = index.key?.name === 'text' && index.key?.description === 'text';
    if (isNameDescriptionTextIndex && index.name !== 'name_text_description_text') {
      await tripsCollection.dropIndex(index.name);
    }
  }
  await tripsCollection.createIndex(
    { name: 'text', description: 'text' }
  );
};

export { initializeDatabase, starterCollections };
