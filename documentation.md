# API Documentation — Telegram AI Assistant

## Base URL
```
http://localhost:3000
```

## Authentication
Uses `telegramUserId` for user identification. No additional authentication required.

---

## User Management Endpoints

### Create / Get User
`POST /user`  
Create a new user or get an existing user.

Request Body:
```json
{
    "telegramUserId": "string (required)",
    "telegramUsername" : "String (required)"
}
```

Response:
```json
{
    "_id": "string",
    "telegramUserId": "string",
    "telegramUsername": "string",
    "isActive": "boolean",
    "createdAt": "date",
    "updatedAt": "date"
}
```

### Reset User Data
`POST /user/reset/:telegramUserId`  
Reset all user data (vectors and text chunks).

Path Parameters:
- `telegramUserId` (required)

Response:
```json
{
    "message": "User data reset successfully"
}
```

### Delete User
`DELETE /user/:telegramUserId`  
Completely delete user and all their data.

Path Parameters:
- `telegramUserId` (required)

Response:
```json
{
    "message": "User deleted successfully"
}
```

---

## Text Storage Endpoints

### Store Text
`POST /text/store`  
Store and vectorize text for a user.

Request Body:
```json
{
    "telegramUserId": "string (required)",
    "text": "string (required)",
    "source": "string (optional, default: 'user_input')"
}
```

Response:
```json
{
    "success": "boolean",
    "message": "string",
    "chunkIds": ["string array"],
    "chunksCount": "number",
    "totalUserChunks": "number"
}
```

### Get Chunks Count
`GET /text/chunks/count/:telegramUserId`  
Get number of text chunks stored for a user.

Path Parameters:
- `telegramUserId` (required)

Response:
```json
{
    "count": "number",
    "sessions": "number"
}
```

### Get User Text Info
`GET /text/info/:telegramUserId`  
Get detailed information about user's stored texts.

Path Parameters:
- `telegramUserId` (required)

Response:
```json
{
    "sessions": "number",
    "totalChunks": "number"
}
```

---

## Chat / Question Answering Endpoints

### Ask Question
`POST /chat/ask`  
Ask a question based on user's stored text.

Request Body:
```json
{
    "telegramUserId": "string (required)",
    "question": "string (required)",
    "maxResults": "number (optional, default: 5)",
    "model": "string (optional, default: 'gpt-3.5-turbo')"
}
```

Response:
```json
{
    "success": "boolean",
    "answer": "string",
    "sources": ["string array"],
    "chunkCount": "number",
    "modelUsed": "string",
    "processingTime": "number"
}
```

### Get Chat History
`GET /chat/history/:telegramUserId`  
Get complete chat history for a user.

Path Parameters:
- `telegramUserId` (required)

Query Parameters:
- `limit` (optional, default: 20)

Response:
```json
{
    "history": [
        {
            "role": "user|assistant|system",
            "content": "string",
            "timestamp": "date",
            "metadata": {
                "chunkCount": "number",
                "modelUsed": "string",
                "sources": ["string array"],
                "processingTime": "number",
                "noContext": "boolean"
            }
        }
    ],
    "summary": {
        "totalMessages": "number",
        "userMessages": "number",
        "assistantMessages": "number",
        "lastActivity": "date",
        "firstActivity": "date"
    }
}
```

### Get Filtered Chat History
`GET /chat/history/:telegramUserId/filtered`  
Get filtered chat history by role or date range.

Path Parameters:
- `telegramUserId` (required)

Query Parameters:
- `role` (optional: `user`, `assistant`, `system`)
- `startDate` (optional: ISO date string)
- `endDate` (optional: ISO date string)
- `limit` (optional, default: 20)

Response:
```json
{
    "history": [
        {
            "role": "string",
            "content": "string",
            "timestamp": "date",
            "metadata": "object"
        }
    ]
}
```

### Clear Chat History (Single User)
`DELETE /chat/history/:telegramUserId`  
Clear chat history for a single user.

Path Parameters:
- `telegramUserId` (required)

Response:
```json
{
    "message": "Chat history cleared successfully"
}
```

### Clear Chat History (Multiple Users)
`DELETE /chat/history`  
Clear chat history for multiple users.

Request Body:
```json
{
    "telegramUserIds": ["string array (required)"]
}
```

Response:
```json
{
    "message": "string",
    "deletedCount": "number"
}
```

### Get Conversation Summary
`GET /chat/summary/:telegramUserId`  
Get conversation statistics only.

Path Parameters:
- `telegramUserId` (required)

Response:
```json
{
    "summary": {
        "totalMessages": "number",
        "userMessages": "number",
        "assistantMessages": "number",
        "lastActivity": "date",
        "firstActivity": "date"
    }
}
```

### Get Chat Status
`GET /chat/status/:telegramUserId`  
Get current chat status and last message.

Path Parameters:
- `telegramUserId` (required)

Response:
```json
{
    "status": "active|inactive",
    "userId": "string",
    "lastMessage": "object|null",
    "summary": {
        "totalMessages": "number",
        "userMessages": "number",
        "assistantMessages": "number",
        "lastActivity": "date",
        "firstActivity": "date"
    }
}
```

---

## Quiz Generation Endpoints

### Generate Quiz
`POST /quiz/generate`  
Generate a quiz from user's stored text.

Request Body:
```json
{
    "telegramUserId": "string (required)",
    "questionCount": "number (optional, default: 5)",
    "difficulty": "string (optional: 'easy', 'medium', 'hard', default: 'medium')",
    "quizType": "string (optional: 'multiple_choice', 'true_false', default: 'multiple_choice')",
    "topic": "string (optional)",
    "model": "string (optional, default: 'gpt-3.5-turbo')"
}
```

Response:
```json
{
    "success": "boolean",
    "message": "string",
    "quizId": "string",
    "quiz": {
        "id": "string",
        "title": "string",
        "questions": [
            {
                "id": "number",
                "question": "string",
                "options": ["string array"]
            }
        ],
        "questionCount": "number",
        "difficulty": "string",
        "expiresAt": "date"
    }
}
```

### Submit Quiz
`POST /quiz/submit`  
Submit answers for a quiz and get results.

Request Body:
```json
{
    "quizId": "string (required)",
    "answers": [
        {
            "questionId": "string (required - question index as string)",
            "selectedAnswer": "number (required - option index)"
        }
    ]
}
```

Response:
```json
{
    "success": "boolean",
    "message": "string",
    "result": {
        "score": "number",
        "correctAnswers": "number",
        "totalQuestions": "number",
        "answers": [
            {
                "questionIndex": "number",
                "question": "string",
                "selectedOption": "string",
                "correctOption": "string",
                "isCorrect": "boolean",
                "explanation": "string (only for incorrect answers)"
            }
        ]
    }
}
```

### Get Quiz
`GET /quiz/:quizId`  
Get quiz details (without correct answers for pending quizzes).

Path Parameters:
- `quizId` (required)

Response (pending):
```json
{
    "_id": "string",
    "telegramUserId": "string",
    "title": "string",
    "questions": [
        {
            "question": "string",
            "options": ["string array"]
        }
    ],
    "status": "string",
    "expiresAt": "date",
    "metadata": "object"
}
```

Response (completed):
```json
{
    "_id": "string",
    "telegramUserId": "string",
    "title": "string",
    "questions": [
        {
            "question": "string",
            "options": ["string array"],
            "correctAnswer": "number",
            "explanation": "string"
        }
    ],
    "status": "string",
    "result": "object",
    "expiresAt": "date",
    "metadata": "object"
}
```

### Get User Quizzes
`GET /quiz/user/:telegramUserId`  
Get all quizzes for a user.

Path Parameters:
- `telegramUserId` (required)

Query Parameters:
- `limit` (optional, default: 10)

Response:
```json
{
    "quizzes": [
        {
            "_id": "string",
            "title": "string",
            "status": "string",
            "createdAt": "date",
            "expiresAt": "date",
            "metadata": "object",
            "result": "object (if completed)"
        }
    ]
}
```

### Get User Quiz Statistics
`GET /quiz/stats/:telegramUserId`  
Get quiz performance statistics for a user.

Path Parameters:
- `telegramUserId` (required)

Response:
```json
{
    "stats": {
        "totalQuizzes": "number",
        "completedQuizzes": "number",
        "averageScore": "number",
        "bestScore": "number",
        "quizzesByDifficulty": {
            "easy": "number",
            "medium": "number",
            "hard": "number"
        }
    }
}
```

### Delete Quiz
`DELETE /quiz/:quizId`  
Delete a specific quiz.

Path Parameters:
- `quizId` (required)

Response:
```json
{
    "message": "Quiz deleted successfully"
}
```

---

## Error Responses
All endpoints return a consistent error format:

```json
{
    "statusCode": "number",
    "timestamp": "date",
    "path": "string",
    "message": "string"
}
```

Common status codes:
- `400` Bad Request — invalid input
- `404` Not Found — resource not found
- `500` Internal Server Error
