# Subterra Setup Guide

This guide will help you set up the Subterra application locally.

## Prerequisites

Ensure you have the following installed:
- **Node.js** (v18+)
- **Flutter SDK** (v3.0+)
- **Python** (v3.9+)
- **Docker** & **Docker Compose**
- **Git**

## 1. Backend Setup

The backend is built with Node.js, Express, and GraphQL.

1.  **Navigate to the backend directory:**
    ```bash
    cd backend
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Configure Environment Variables:**
    Copy the example environment file:
    ```bash
    cp .env.example .env
    ```
    Open `.env` and fill in the required values:
    -   `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`: From your Firebase Service Account.
    -   `REDIS_HOST`, `REDIS_PORT`: Default is `localhost` and `6379`.
    -   `MSG91_AUTH_KEY`: Get from MSG91 dashboard.
    -   `GEMINI_API_KEY`: Get from Google AI Studio.
    -   `NASA_API_KEY`: Get from NASA POWER API.
    -   `WRIS_API_KEY`: Get from India-WRIS (if applicable).

4.  **Firebase Setup:**
    -   Create a Firebase project.
    -   Generate a Service Account key (JSON).
    -   Place the JSON content into your `.env` file or configure the `firebase.js` to load it from a file. *Note: The current setup expects environment variables.*

5.  **Run the Server:**
    ```bash
    npm run dev
    ```
    The server will start at `http://localhost:5000`.
    GraphQL Playground: `http://localhost:5000/graphql`

## 2. ML Pipeline Setup

The ML pipeline uses Python, TensorFlow, and FastAPI.

1.  **Navigate to the ML directory:**
    ```bash
    cd backend/ml
    ```

2.  **Create a Virtual Environment (Recommended):**
    ```bash
    python -m venv venv
    source venv/bin/activate  # On Windows: venv\Scripts\activate
    ```

3.  **Install Dependencies:**
    ```bash
    pip install -e .
    ```
    *Note: This uses `pyproject.toml`.*

4.  **Run the Inference Service:**
    ```bash
    uvicorn inference.service:app --reload --port 8000
    ```
    The API will be available at `http://localhost:8000`.
    Docs: `http://localhost:8000/docs`

## 3. Frontend Setup (Flutter)

The frontend is a Flutter mobile application.

1.  **Navigate to the project root:**
    ```bash
    cd ..  # If you are in backend/ml, go back to root
    ```

2.  **Install Dependencies:**
    ```bash
    flutter pub get
    ```

3.  **Run the App:**
    -   Connect a device or start an emulator.
    -   Run:
        ```bash
        flutter run
        ```

## 4. Docker Deployment (Recommended)

You can run the entire stack (Backend, ML, Redis, NGINX) using Docker Compose.

1.  **Navigate to the backend directory:**
    ```bash
    cd backend
    ```

2.  **Build and Run:**
    ```bash
    docker-compose up --build
    ```

    This will start:
    -   **Backend**: `http://localhost:5000`
    -   **ML Service**: `http://localhost:8000`
    -   **Redis**: `localhost:6379`
    -   **NGINX**: Load balancer (configured ports)

## Troubleshooting

-   **Redis Connection Error**: Ensure Redis is running (`docker run -p 6379:6379 redis`) or use Docker Compose.
-   **Firebase Error**: Verify your service account credentials in `.env`.
-   **Flutter Issues**: Run `flutter doctor` to check your environment.
