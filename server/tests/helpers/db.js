const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod;
process.env.JWT_SECRET = 'test-secret';

exports.connect = async () => {
  // Set TEST_MONGO_URI to use a real database instead of the in-memory one.
  const uri = process.env.TEST_MONGO_URI || (mongod = await MongoMemoryServer.create()).getUri();
  await mongoose.connect(uri);
};

exports.clear = async () => {
  for (const c of Object.values(mongoose.connection.collections)) await c.deleteMany({});
};

exports.close = async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
};
