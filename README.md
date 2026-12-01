# BookNook — Backend API

The BookNook backend is a REST API built with Node.js, Express.js, and MongoDB. It handles book management, borrowing operations, book availability, and authentication verification.

**Live API:** https://booknook-server-eihr.onrender.com/

**Server Repository:** https://github.com/mdmahdi-dev/booknook-server

**Client Repository:** https://github.com/mdmahdi-dev/booknook-client

## Features

- **Book Management:** Create, retrieve, update, and delete books.
- **Borrowing System:** Save borrowing records for authenticated users.
- **Book Returns:** Return borrowed books and update availability.
- **Availability Management:** Automatically decrease available copies when borrowing and increase them when returning.
- **Duplicate Borrow Prevention:** Prevent a user from borrowing the same book more than once while an active borrow exists.
- **JWT Authentication:** Verify authenticated requests using JSON Web Tokens.
- **Ownership Validation:** Restrict protected operations according to user ownership.
- **MongoDB Integration:** Persist books and borrowing records in MongoDB.

## Technology Stack

- Node.js
- Express.js 5
- MongoDB Native Driver
- JSON Web Tokens
- jose
- Better Auth JWKS
- CORS
- dotenv

## API Endpoints

The backend provides the following eight API endpoints:

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/books` | Retrieve all books |
| GET | `/api/books/:id` | Retrieve a single book |
| POST | `/api/books` | Add a new book |
| PATCH | `/api/books/:id` | Update a book |
| DELETE | `/api/books/:id` | Delete a book |
| POST | `/api/borrows` | Borrow a book |
| GET | `/api/borrows` | Retrieve the authenticated user's borrows |
| DELETE | `/api/borrows/:id` | Return a borrowed book |

## Getting Started

### Prerequisites

- Node.js 20.19 or later
- npm
- MongoDB database

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/mdmahdi-dev/booknook-server.git
   ```

2. Navigate to the server directory:

   ```bash
   cd booknook-server
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Create a `.env` file in the project root and configure the required environment variables.

### Environment Variables

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `DB_NAME` | MongoDB database name |
| `CLIENT_ORIGIN` | Allowed frontend origin for CORS |
| `BETTER_AUTH_JWKS_URL` | Better Auth JSON Web Key Set endpoint used for JWT verification |
| `NODE_ENV` | Application environment |

Keep credentials and secrets private. Never commit the `.env` file.

### Run the Server

Start the development server:

```bash
npm run dev
```

The API runs on the configured port.

For production:

```bash
npm start
```

## Authentication and Security

The backend verifies JWTs issued through Better Auth using its JWKS endpoint and the `jose` library.

Protected API operations validate the authenticated user and enforce ownership rules where required.

## Database

BookNook uses MongoDB with the native MongoDB driver.

The main collections are:

- `books` — stores book information and availability.
- `borrows` — stores borrowing records, including user and book information.

## Deployment

The backend is deployed on Render.

**Live API:** https://booknook-server-eihr.onrender.com/

**Frontend:** https://booknook-client-jet.vercel.app/

## Related Project

**Frontend Repository:** https://github.com/mdmahdi-dev/booknook-client

## Author

Developed as Programming Hero Assignment 8.
