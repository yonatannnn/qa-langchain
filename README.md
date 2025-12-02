# Telegram AI Assistant

A NestJS-based Telegram AI assistant that provides intelligent text storage, vector search, chat functionality, and quiz generation using OpenAI and Pinecone.

## Features

- **Text Storage & Vectorization**: Store and vectorize user text using OpenAI embeddings and Pinecone
- **Intelligent Chat**: Ask questions based on stored text with context-aware responses
- **Quiz Generation**: Generate quizzes from stored text with multiple difficulty levels
- **User Management**: Complete user lifecycle management with data reset capabilities
- **Chat History**: Track and manage conversation history with filtering options

## Tech Stack

- **Framework**: NestJS
- **Database**: MongoDB (via Mongoose)
- **Vector Database**: Pinecone
- **AI/ML**: OpenAI (GPT-3.5-turbo, text-embedding-3-small)
- **Language**: TypeScript

## Prerequisites

- Node.js (v18 or higher)
- MongoDB instance
- Pinecone account and API key
- OpenAI API key

## Installation

```bash
# Install dependencies
npm install
```

## Environment Variables

Create a `.env` file in the root directory with the following variables:

```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/telegram-ai-bot

# Pinecone
PINECONE_API_KEY=your_pinecone_api_key

# OpenAI
OPENAI_API_KEY=your_openai_api_key

# Server
PORT=3000
```

## Running the Application

```bash
# Development mode
npm run start:dev

# Production mode
npm run build
npm run start:prod

# Watch mode
npm run start:debug
```

The application will be available at `http://localhost:3000` (or the port specified in your `.env` file).

## API Endpoints

### User Management

#### Create / Get User
- **POST** `/user`
- Create a new user or retrieve an existing user
- Body: `{ "telegramUserId": "string", "telegramUsername": "string" }`

#### Reset User Data
- **POST** `/user/reset/:telegramUserId`
- Reset all user data (vectors and text chunks)

#### Delete User
- **DELETE** `/user/:telegramUserId`
- Completely delete user and all their data

### Text Storage

#### Store Text
- **POST** `/text/store`
- Store and vectorize text for a user
- Body: `{ "telegramUserId": "string", "text": "string", "source": "string (optional)" }`

#### Get Chunks Count
- **GET** `/text/chunks/count/:telegramUserId`
- Get number of text chunks stored for a user

#### Get User Text Info
- **GET** `/text/info/:telegramUserId`
- Get detailed information about user's stored texts

### Chat / Question Answering

#### Ask Question
- **POST** `/chat/ask`
- Ask a question based on user's stored text
- Body: `{ "telegramUserId": "string", "question": "string", "maxResults": "number (optional)", "model": "string (optional)" }`

#### Get Chat History
- **GET** `/chat/history/:telegramUserId?limit=20`
- Get complete chat history for a user

#### Get Filtered Chat History
- **GET** `/chat/history/:telegramUserId/filtered?role=user&startDate=2024-01-01&endDate=2024-12-31&limit=20`
- Get filtered chat history by role or date range

#### Clear Chat History
- **DELETE** `/chat/history/:telegramUserId`
- Clear chat history for a single user

#### Get Conversation Summary
- **GET** `/chat/summary/:telegramUserId`
- Get conversation statistics only

#### Get Chat Status
- **GET** `/chat/status/:telegramUserId`
- Get current chat status and last message

### Quiz Generation

#### Generate Quiz
- **POST** `/quiz/generate`
- Generate a quiz from user's stored text
- Body: `{ "telegramUserId": "string", "questionCount": "number (optional)", "difficulty": "easy|medium|hard (optional)", "quizType": "multiple_choice|true_false (optional)", "topic": "string (optional)", "model": "string (optional)" }`

#### Submit Quiz
- **POST** `/quiz/submit`
- Submit answers for a quiz and get results
- Body: `{ "quizId": "string", "answers": [{ "questionId": "string", "selectedAnswer": "number" }] }`

#### Get Quiz
- **GET** `/quiz/:quizId`
- Get quiz details (without correct answers for pending quizzes)

#### Get User Quizzes
- **GET** `/quiz/user/:telegramUserId?limit=10`
- Get all quizzes for a user

#### Get User Quiz Statistics
- **GET** `/quiz/stats/:telegramUserId`
- Get quiz performance statistics for a user

#### Delete Quiz
- **DELETE** `/quiz/:quizId`
- Delete a specific quiz

## Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov

# Watch mode
npm run test:watch
```

## Project Structure

```
src/
├── modules/
│   ├── user/           # User management module
│   ├── vector-store/   # Pinecone vector storage service
│   ├── text-storage/   # Text storage and chunking
│   ├── chat/           # Chat and Q&A functionality
│   └── quiz/           # Quiz generation and management
├── app.module.ts       # Root application module
└── main.ts            # Application entry point
```

## Documentation

For detailed API documentation, see [documentation.md](./documentation.md).

## License

MIT
