const { getClient } = require("../db");

const UNSUPPORTED_TRANSACTION_CODES = new Set([20, 303]);

let warnedAboutFallback = false;

function isTransactionsUnsupportedError(error) {
  if (!error) {
    return false;
  }
  if (UNSUPPORTED_TRANSACTION_CODES.has(error.code)) {
    return true;
  }

  const message = String(error.message || "");
  return (
    /transaction numbers are only allowed/i.test(message) ||
    /transactions are not supported/i.test(message) ||
    /transaction support is not available/i.test(message)
  );
}

async function withTransaction(work, fallback) {
  const session = getClient().startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      result = await work(session);
    });

    return result;
  } catch (error) {
    if (!isTransactionsUnsupportedError(error)) {
      throw error;
    }

    if (!warnedAboutFallback) {
      warnedAboutFallback = true;
      console.warn(
        "[db] MongoDB transactions are unavailable; using compensating writes."
      );
    }

    return fallback();
  } finally {
    await session.endSession();
  }
}

module.exports = { withTransaction, isTransactionsUnsupportedError };
