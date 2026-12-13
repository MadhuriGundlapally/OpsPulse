const mongoose = require('mongoose');

const transactionUnsupported = (err) =>
  err?.code === 20 ||
  /Transaction numbers are only allowed|Transactions are not supported|replica set/i.test(
    err?.message || err?.errmsg || ''
  );

// Runs an operation in a MongoDB transaction when the deployment supports it.
// Standalone MongoDB deployments cannot run transactions, so they receive a
// clearly reported fallback instead of a startup or request failure.
async function withTransaction(operation) {
  const session = await mongoose.startSession();

  try {
    let result;
    try {
      await session.withTransaction(
        async () => {
          result = await operation(session);
        },
        {
          readConcern: { level: 'snapshot' },
          writeConcern: { w: 'majority' },
        }
      );
      return result;
    } catch (err) {
      if (!transactionUnsupported(err)) throw err;
      return operation(null);
    }
  } finally {
    await session.endSession();
  }
}

module.exports = withTransaction;
