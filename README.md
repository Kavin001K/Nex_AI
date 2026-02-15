# NEX AI

NEX AI is a next-generation professional networking platform powered by AI.

## Project Structure

This repository is organized into the following directories:

*   **`frontend/`**: The React Native / Expo mobile application.
*   **`backend/`**: Server-side code and database schema.
    *   **`server/`**: Node.js/Express application (Landing page, API).
    *   **`database/`**: Consolidated Supabase SQL schema (`schema.sql`).
*   **`docs/`**: Project documentation, guides, and design specs.

## Getting Started

### Frontend (Mobile App)

1.  Navigate to `frontend/`:
    ```bash
    cd frontend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Start the development server:
    ```bash
    npx expo start
    ```

### Backend (Database)

The consolidated database schema is located at `backend/database/schema.sql`.

1.  Copy the contents of `backend/database/schema.sql`.
2.  Paste it into the [Supabase SQL Editor](https://supabase.com/dashboard/project/_/sql).
3.  Run the script to set up the complete database (Tables, RLS, Functions, Storage).

### Backend (Server)

1.  Navigate to `backend/server/`:
    ```bash
    cd backend/server
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Start the server:
    ```bash
    npm start
    ```

## Documentation

See the `docs/` folder for:
*   [Design Guidelines](docs/design_guidelines.md)
*   [Hosting Guide](docs/HOSTING_GUIDE.md)
*   [Launch Checklist](docs/LAUNCH_CHECKLIST.md)
