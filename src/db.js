const { MongoClient } = require("mongodb");

const DEFAULT_DB_NAME = "booknook";

let client = null;
let db = null;
let connected = false;

function getDbName() {
  return process.env.DB_NAME || DEFAULT_DB_NAME;
}

async function ensureIndexes(database) {
  await database.collection("borrows").createIndexes([
    {
      key: { userEmail: 1, bookId: 1 },
      name: "uniq_active_borrow_per_user_book",
      unique: true,
      partialFilterExpression: { returnDate: null },
    },
    {
      key: { userEmail: 1, borrowDate: -1 },
      name: "borrows_by_user_and_date",
    },
  ]);
}

async function connectToDatabase() {
  if (db && connected) {
    return db;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not defined. Add it to your .env file.");
  }

  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  try {
    await client.connect();
    db = client.db(getDbName());
    await db.command({ ping: 1 });
    await ensureIndexes(db);
    connected = true;

    return db;
  } catch (error) {
    await client.close().catch(() => {});
    client = null;
    db = null;
    connected = false;
    throw error;
  }
}

function getDb() {
  if (!db || !connected) {
    throw new Error("Database is not connected. Call connectToDatabase() first.");
  }

  return db;
}

function getClient() {
  if (!client || !connected) {
    throw new Error("Database is not connected. Call connectToDatabase() first.");
  }

  return client;
}

function isDatabaseConnected() {
  return connected;
}

async function closeDatabase() {
  if (!client) {
    connected = false;
    db = null;
    return;
  }

  try {
    await client.close();
  } finally {
    client = null;
    db = null;
    connected = false;
  }
}

module.exports = {
  connectToDatabase,
  getDb,
  getClient,
  isDatabaseConnected,
  closeDatabase,
};
