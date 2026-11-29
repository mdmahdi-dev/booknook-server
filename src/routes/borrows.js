const express = require("express");
const { getDb } = require("../db");
const { authenticate } = require("../middleware/authenticate");
const { HttpError } = require("../lib/http-error");
const { parseObjectId, ensureBody } = require("../lib/validation");
const { withTransaction } = require("../lib/transaction");

const router = express.Router();
const BOOKS_COLLECTION = "books";
const BORROWS_COLLECTION = "borrows";
const DUPLICATE_KEY_ERROR = 11000;

function createBorrowDocument(book, userEmail) {
  return {
    bookId: book._id,
    bookTitle: book.title,
    bookImage: book.image || "",
    userEmail,
    borrowDate: new Date(),
    returnDate: null,
  };
}

async function throwBookBorrowError(books, bookId, session) {
  const options = { projection: { _id: 1 } };
  if (session) {
    options.session = session;
  }

  const book = await books.findOne({ _id: bookId }, options);
  if (!book) {
    throw new HttpError(404, "Book not found.");
  }

  throw new HttpError(409, "No copies are available for this book.");
}

function throwDuplicateBorrowError(error) {
  if (error.code === DUPLICATE_KEY_ERROR) {
    throw new HttpError(409, "You have already borrowed this book.");
  }

  throw error;
}

async function borrowBook({ bookId, userEmail }) {
  const db = getDb();
  const books = db.collection(BOOKS_COLLECTION);
  const borrows = db.collection(BORROWS_COLLECTION);

  const activeBorrow = await borrows.findOne({
    bookId,
    userEmail,
    returnDate: null,
  });
  if (activeBorrow) {
    throw new HttpError(409, "You have already borrowed this book.");
  }

  return withTransaction(
    async (session) => {
      const book = await books.findOneAndUpdate(
        { _id: bookId, availableCopies: { $gt: 0 } },
        { $inc: { availableCopies: -1 } },
        { returnDocument: "after", session }
      );

      if (!book) {
        await throwBookBorrowError(books, bookId, session);
      }

      const borrow = createBorrowDocument(book, userEmail);

      try {
        const result = await borrows.insertOne(borrow, { session });
        return { _id: result.insertedId, ...borrow };
      } catch (error) {
        throwDuplicateBorrowError(error);
      }
    },
    async () => borrowBookFallback({ bookId, userEmail })
  );
}

async function borrowBookFallback({ bookId, userEmail }) {
  const db = getDb();
  const books = db.collection(BOOKS_COLLECTION);
  const borrows = db.collection(BORROWS_COLLECTION);

  const activeBorrow = await borrows.findOne({
    bookId,
    userEmail,
    returnDate: null,
  });
  if (activeBorrow) {
    throw new HttpError(409, "You have already borrowed this book.");
  }

  const book = await books.findOneAndUpdate(
    { _id: bookId, availableCopies: { $gt: 0 } },
    { $inc: { availableCopies: -1 } },
    { returnDocument: "after" }
  );

  if (!book) {
    await throwBookBorrowError(books, bookId);
  }

  const borrow = createBorrowDocument(book, userEmail);

  try {
    const result = await borrows.insertOne(borrow);
    return { _id: result.insertedId, ...borrow };
  } catch (error) {
    await books
      .updateOne({ _id: bookId }, { $inc: { availableCopies: 1 } })
      .catch((compensationError) => {
        console.error(
          "[borrows] Failed to restore availableCopies:",
          compensationError
        );
      });
    throwDuplicateBorrowError(error);
  }
}

async function returnBorrow({ borrowId, userEmail }) {
  const db = getDb();
  const books = db.collection(BOOKS_COLLECTION);
  const borrows = db.collection(BORROWS_COLLECTION);

  return withTransaction(
    async (session) => {
      const borrow = await borrows.findOneAndUpdate(
        { _id: borrowId, userEmail, returnDate: null },
        { $set: { returnDate: new Date() } },
        { returnDocument: "after", session }
      );

      if (!borrow) {
        throw new HttpError(404, "Active borrow not found.");
      }

      await books.updateOne(
        { _id: borrow.bookId },
        { $inc: { availableCopies: 1 } },
        { session }
      );

      return borrow;
    },
    async () => returnBorrowFallback({ borrowId, userEmail })
  );
}

async function returnBorrowFallback({ borrowId, userEmail }) {
  const db = getDb();
  const books = db.collection(BOOKS_COLLECTION);
  const borrows = db.collection(BORROWS_COLLECTION);

  const borrow = await borrows.findOneAndUpdate(
    { _id: borrowId, userEmail, returnDate: null },
    { $set: { returnDate: new Date() } },
    { returnDocument: "after" }
  );

  if (!borrow) {
    throw new HttpError(404, "Active borrow not found.");
  }

  try {
    await books.updateOne(
      { _id: borrow.bookId },
      { $inc: { availableCopies: 1 } }
    );
  } catch (error) {
    await borrows
      .updateOne(
        { _id: borrowId, userEmail, returnDate: borrow.returnDate },
        { $set: { returnDate: null } }
      )
      .catch((compensationError) => {
        console.error(
          "[borrows] Failed to restore borrow state:",
          compensationError
        );
      });
    throw error;
  }

  return borrow;
}

router.post("/", authenticate, async (req, res) => {
  const body = ensureBody(req.body);

  if (body.bookId === undefined) {
    throw new HttpError(400, '"bookId" is required.');
  }

  const bookId = parseObjectId(body.bookId, "book id");
  const borrow = await borrowBook({ bookId, userEmail: req.user.email });

  res.status(201).json(borrow);
});

router.get("/", authenticate, async (req, res) => {
  const borrows = await getDb()
    .collection(BORROWS_COLLECTION)
    .find({ userEmail: req.user.email })
    .sort({ borrowDate: -1 })
    .toArray();

  res.status(200).json(borrows);
});

router.delete("/:id", authenticate, async (req, res) => {
  const borrowId = parseObjectId(req.params.id, "borrow id");
  const borrow = await returnBorrow({
    borrowId,
    userEmail: req.user.email,
  });

  res.status(200).json(borrow);
});

module.exports = router;
