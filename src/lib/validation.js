const { ObjectId } = require("mongodb");
const { HttpError } = require("./http-error");

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function parseObjectId(value, label = "id") {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new HttpError(400, `Invalid ${label}.`);
  }

  return new ObjectId(value);
}

function ensureBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }

  return body;
}

function readString(
  body,
  field,
  { required = false, maxLength = 5000, defaultValue } = {}
) {
  const value = body[field];

  if (value === undefined) {
    if (required) {
      throw new HttpError(400, `"${field}" is required.`);
    }
    return defaultValue;
  }

  if (typeof value !== "string") {
    throw new HttpError(400, `"${field}" must be a string.`);
  }

  const trimmed = value.trim();
  if (required && !trimmed) {
    throw new HttpError(400, `"${field}" cannot be empty.`);
  }
  if (trimmed.length > maxLength) {
    throw new HttpError(
      400,
      `"${field}" must be at most ${maxLength} characters.`
    );
  }

  return trimmed;
}

function readNonNegativeInteger(body, field, { defaultValue } = {}) {
  const value = body[field];

  if (value === undefined) {
    return defaultValue;
  }
  if (!Number.isInteger(value) || value < 0) {
    throw new HttpError(400, `"${field}" must be a non-negative integer.`);
  }

  return value;
}

module.exports = {
  parseObjectId,
  ensureBody,
  readString,
  readNonNegativeInteger,
};
