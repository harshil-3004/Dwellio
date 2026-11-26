# ⚙️ Dwellio — Backend API

This folder contains the REST API server and real-time WebSocket service for **Dwellio**.

## 🛠️ Tech Stack
- **Runtime**: [Node.js](https://nodejs.org/) (ES Modules)
- **Framework**: [Express 4](https://expressjs.com/)
- **Database**: [MongoDB](https://www.mongodb.com/) via [Mongoose 8](https://mongoosejs.com/)
- **Real-Time**: [Socket.io](https://socket.io/)
- **Authentication**: [JWT (jsonwebtoken)](https://jwt.io/) & [bcryptjs](https://www.npmjs.com/package/bcryptjs)
- **Validation**: [express-validator](https://express-validator.github.io/)
- **Testing**: Built-in Node test runner (`node --test`)

## 🚀 Setup & Execution

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment**:
   ```bash
   cp .env.example .env
   ```
   Ensure `MONGODB_URI` points to your running MongoDB instance, and set a unique `JWT_SECRET`.

3. **Seed Database** *(Development only)*:
   ```bash
   npm run seed
   ```

4. **Start Development Server** *(with nodemon reload)*:
   ```bash
   npm run dev
   ```
   API runs at `http://localhost:5000`.

5. **Run Tests**:
   ```bash
   npm test
   ```
