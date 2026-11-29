const express = require("express");
const { getDb } = require("../db");
const { authenticate } = require("../middleware/authenticate");
const { HttpError } = require("../lib/http-error");
const {
  parseObjectId,
  ensureBody,
  readString,
  readNonNegativeInteger,
} = require("../lib/validation");

const router = express.Router();
const BOOKS_COLLECTION = "books";

function isBookOwner(book, email) {
  return (
    typeof book.addedByEmail === "string" &&
    book.addedByEmail.trim().toLowerCase() === email
  );
}

router.get("/", async (req, res) => {
  const books = await getDb().collection(BOOKS_COLLECTION).find({}).toArray();

  res.status(200).json(books);
});

router.get("/:id", async (req, res) => {
  const bookId = parseObjectId(req.params.id, "book id");
  const book = await getDb()
    .collection(BOOKS_COLLECTION)
    .findOne({ _id: bookId });

  if (!book) {
    throw new HttpError(404, "Book not found.");
  }

  res.status(200).json(book);
});

router.post("/", authenticate, async (req, res) => {
  const body = ensureBody(req.body);
  const title = readString(body, "title", { required: true, maxLength: 300 });
  const author = readString(body, "author", { required: true, maxLength: 200 });
  const category = readString(body, "category", {
    defaultValue: "",
    maxLength: 100,
  });
  const image = readString(body, "image", {
    defaultValue: "",
    maxLength: 2000000,
  });
  const description = readString(body, "description", {
    defaultValue: "",
    maxLength: 10000,
  });
  const totalCopies = readNonNegativeInteger(body, "totalCopies", {
    defaultValue: 1,
  });
  const availableCopies = readNonNegativeInteger(body, "availableCopies", {
    defaultValue: totalCopies,
  });

  if (availableCopies > totalCopies) {
    throw new HttpError(
      400,
      '"availableCopies" cannot exceed "totalCopies".'
    );
  }

  const book = {
    title,
    author,
    category,
    image,
    description,
    addedByName: req.user.name || req.user.email,
    addedByEmail: req.user.email,
    totalCopies,
    availableCopies,
    createdAt: new Date(),
  };

  const result = await getDb().collection(BOOKS_COLLECTION).insertOne(book);

  res.status(201).json({ _id: result.insertedId, ...book });
});

router.patch("/:id", authenticate, async (req, res) => {
  const bookId = parseObjectId(req.params.id, "book id");
  const body = ensureBody(req.body);
  const updates = {};

  if (body.title !== undefined) {
    updates.title = readString(body, "title", {
      required: true,
      maxLength: 300,
    });
  }
  if (body.author !== undefined) {
    updates.author = readString(body, "author", {
      required: true,
      maxLength: 200,
    });
  }
  if (body.category !== undefined) {
    updates.category = readString(body, "category", { maxLength: 100 });
  }
  if (body.image !== undefined) {
    updates.image = readString(body, "image", { maxLength: 2000000 });
  }
  if (body.description !== undefined) {
    updates.description = readString(body, "description", {
      maxLength: 10000,
    });
  }
  if (body.totalCopies !== undefined) {
    updates.totalCopies = readNonNegativeInteger(body, "totalCopies");
  }
  if (body.availableCopies !== undefined) {
    updates.availableCopies = readNonNegativeInteger(body, "availableCopies");
  }

  if (Object.keys(updates).length === 0) {
    throw new HttpError(400, "No valid fields to update.");
  }

  const books = getDb().collection(BOOKS_COLLECTION);
  const existing = await books.findOne({ _id: bookId });

  if (!existing) {
    throw new HttpError(404, "Book not found.");
  }
  if (!isBookOwner(existing, req.user.email)) {
    throw new HttpError(403, "You can only update books you added.");
  }

  const nextTotal = updates.totalCopies ?? existing.totalCopies;
  const nextAvailable = updates.availableCopies ?? existing.availableCopies;
  if (nextAvailable > nextTotal) {
    throw new HttpError(
      400,
      '"availableCopies" cannot exceed "totalCopies".'
    );
  }

  const updated = await books.findOneAndUpdate(
    { _id: bookId },
    { $set: updates },
    { returnDocument: "after" }
  );

  if (!updated) {
    throw new HttpError(404, "Book not found.");
  }

  res.status(200).json(updated);
});

router.delete("/:id", authenticate, async (req, res) => {
  const bookId = parseObjectId(req.params.id, "book id");
  const books = getDb().collection(BOOKS_COLLECTION);
  const existing = await books.findOne({ _id: bookId });

  if (!existing) {
    throw new HttpError(404, "Book not found.");
  }
  if (!isBookOwner(existing, req.user.email)) {
    throw new HttpError(403, "You can only delete books you added.");
  }

  await books.deleteOne({ _id: bookId });

  res.status(200).json({ message: "Book deleted successfully." });
});

module.exports = router;
