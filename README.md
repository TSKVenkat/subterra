# Subterra

Real-Time Groundwater Management App for India

## Overview

Subterra is a mobile-first solution for sustainable groundwater management, featuring:
- Real-time DWLR monitoring (~5,260+ stations)
- AI-powered predictions using Temporal Fusion Transformer
- Multilingual support (10+ Indian languages)
- Offline-first architecture
- SMS alerts for low-connectivity users

## Tech Stack

- **Frontend**: Flutter (Android/iOS/Web)
- **Backend**: Node.js + Express + GraphQL
- **Database**: Firestore + Cloud Storage
- **Caching**: Redis
- **AI/ML**: Vertex AI, TensorFlow, Gemini API, LangGraph
- **Maps**: OpenStreetMap
- **SMS**: MSG91

## Project Structure

```
subterra/
├── backend/           # Node.js backend
│   ├── src/
│   │   ├── config/    # Firebase, Redis config
│   │   ├── controllers/
│   │   ├── services/  # WRIS, NASA, Gemini, SMS
│   │   ├── graphql/   # Schema and resolvers
│   │   └── middleware/
│   └── ml/            # TFT model and LangGraph
├── lib/               # Flutter app
│   ├── core/
│   ├── data/
│   └── features/
└── assets/
```

## Getting Started

### Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your API keys
npm install
npm run dev
```

### Flutter App

```bash
flutter pub get
flutter run
```

## APIs Used

- **India-WRIS**: DWLR water level data
- **NASA POWER**: Rainfall and weather data
- **Gemini**: AI insights generation
- **MSG91**: SMS alerts

## License

MIT
