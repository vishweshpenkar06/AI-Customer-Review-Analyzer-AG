# ReviewIQ Backend

## Setup

1. Install dependencies:
```bash
cd backend
npm install
```

2. Set up PostgreSQL database:
```bash
# Create database
createdb reviewiq

# Copy and edit environment variables
cp .env.example .env
# Edit .env with your database credentials and JWT secret

# Run migration
npm run migrate
```

3. Start the server:
```bash
npm run dev
```

The server will run on http://localhost:3001 by default.

## API Endpoints

### Auth
- `POST /api/auth/signup` - Create account
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/me` - Update user

### Reviews
- `GET /api/reviews` - Get all reviews
- `POST /api/reviews` - Add reviews (bulk)
- `DELETE /api/reviews/:id` - Delete a review
- `DELETE /api/reviews` - Delete all reviews

### Analyses
- `GET /api/analyses` - Get all analyses
- `POST /api/analyses` - Add/update analysis
- `POST /api/analyses/bulk` - Bulk add analyses

### Gemini (Proxied)
- `POST /api/gemini/analyze` - Batch sentiment analysis
- `POST /api/gemini/briefing` - Executive briefing
- `POST /api/gemini/draft` - Response drafting
- `POST /api/gemini/chat` - Oracle chat
- `POST /api/gemini/custom` - Custom analysis
- `POST /api/gemini/test-key` - Test API key

## Frontend Integration

Use `src/services/api.js` to replace localStorage calls:

```javascript
import { authAPI, reviewsAPI, analysesAPI } from './services/api';

// Instead of localStorage.setItem('reviewiq_user', user)
await authAPI.signup({ email, password, businessName });

// Instead of JSON.parse(localStorage.getItem('v3_reviews'))
const { reviews } = await reviewsAPI.list();
```
