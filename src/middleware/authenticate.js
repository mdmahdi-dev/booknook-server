const { createRemoteJWKSet, jwtVerify } = require("jose");
const { HttpError } = require("../lib/http-error");

let cachedJwks = null;
let cachedJwksUrl = null;

function resolveJwksUrl() {
  const explicitUrl =
    process.env.BETTER_AUTH_JWKS_URL || process.env.AUTH_JWKS_URL;
  if (explicitUrl) {
    return explicitUrl;
  }

  const baseUrl = process.env.BETTER_AUTH_URL;
  if (!baseUrl) {
    return null;
  }

  const trimmedBaseUrl = baseUrl.replace(/\/+$/, "");
  if (trimmedBaseUrl.endsWith("/api/auth")) {
    return `${trimmedBaseUrl}/jwks`;
  }

  return `${trimmedBaseUrl}/api/auth/jwks`;
}

function getJwks(url) {
  if (!cachedJwks || cachedJwksUrl !== url) {
    cachedJwks = createRemoteJWKSet(new URL(url));
    cachedJwksUrl = url;
  }

  return cachedJwks;
}

function getVerifyOptions() {
  const options = {};

  if (process.env.JWT_ISSUER) {
    options.issuer = process.env.JWT_ISSUER;
  }
  if (process.env.JWT_AUDIENCE) {
    options.audience = process.env.JWT_AUDIENCE;
  }

  return options;
}

async function authenticate(req, res, next) {
  try {
    const header = req.get("authorization") || "";
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());

    if (!match) {
      res.set("WWW-Authenticate", "Bearer");
      throw new HttpError(401, "Authentication required.");
    }

    const jwksUrl = resolveJwksUrl();
    if (!jwksUrl) {
      throw new HttpError(
        503,
        "Authentication is not configured. Set BETTER_AUTH_JWKS_URL or BETTER_AUTH_URL."
      );
    }

    let jwks;
    try {
      jwks = getJwks(jwksUrl);
    } catch {
      throw new HttpError(503, "Authentication is misconfigured: invalid JWKS URL.");
    }

    let payload;
    try {
      const verified = await jwtVerify(match[1], jwks, getVerifyOptions());
      payload = verified.payload;
    } catch (error) {
      if (String(error.code || "").startsWith("ERR_JWKS")) {
        console.error("[auth] Failed to load JWKS:", error);
        throw new HttpError(503, "Authentication is temporarily unavailable.");
      }
      throw new HttpError(401, "Invalid or expired token.");
    }

    const email =
      typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!email) {
      throw new HttpError(401, "Token is missing required user claims.");
    }

    req.user = {
      id: payload.sub ? String(payload.sub) : null,
      email,
      name: typeof payload.name === "string" ? payload.name.trim() : "",
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { authenticate, resolveJwksUrl, getJwks };
