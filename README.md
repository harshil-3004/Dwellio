# 🏡 Dwellio
### Live Better. Share Smarter.

<p align="center">
  <strong>A smarter way to manage shared living.</strong><br/>
  Expenses, bills, chores, groceries, and everyday household activities —<br/>
  all organized in one beautifully simple place.
</p>

<p align="center">
  <a href="https://github.com/harshil-3004"><img src="https://img.shields.io/badge/Author-Harshil%20Patel-blueviolet?style=flat-square&logo=github" alt="Author Harshil Patel" /></a>
  <img src="https://img.shields.io/badge/Status-Active%20Development-8B7CF6?style=flat-square" alt="Status" />
  <img src="https://img.shields.io/badge/Platform-Progressive%20Web%20App-10B981?style=flat-square&logo=pwa" alt="PWA" />
  <img src="https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-61DAFB?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/Backend-Node%20%2B%20Express%20%2B%20MongoDB-47A248?style=flat-square&logo=mongodb" alt="Node & MongoDB" />
  <img src="https://img.shields.io/badge/Real--Time-Socket.io-010101?style=flat-square&logo=socket.io" alt="Socket.io" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="License" />
</p>

---

## ✨ About Dwellio

Living with flatmates should be fun, not complicated.

Between shared groceries, monthly rent, electricity bills, household chores, and everyday financial splits, keeping everyone on the same page often turns into awkward conversations or chaotic group chats.

**Dwellio brings everything together.**

A modern shared-living management platform designed to help roommates stay organized, track shared finances, distribute household responsibilities, and maintain complete transparency — without endless WhatsApp messages or messy spreadsheets.

---

## 🎯 What Makes Dwellio Special?

| Feature | Description |
|:---|:---|
| 💸 **Shared Expenses** | Add, track, and split household expenses equally or with custom amounts. |
| ⚖️ **Smart Debt Settlements** | Automatically calculates net balances between roommates and simplifies settlement payouts. |
| 🏠 **Household Management** | Create a home or join via 6-character invite code and instant QR code sharing. |
| 🧾 **Bill & Utility Tracking** | Track rent, Wi-Fi, electricity, gas, and recurring subscriptions with due-date alerts. |
| 🧹 **Chore Rotation & Tasks** | Assign chores, track pending/completed statuses, and schedule recurring chores. |
| 🛒 **Shared Shopping List** | Real-time collaborative grocery & household supply list with instant check-offs. |
| 📢 **Notices & Activity Log** | Post household announcements and view a live audit stream of household activities. |
| ⚡ **Live Real-Time Sync** | WebSocket powered multi-device sync via Socket.IO across all flatmate devices. |
| 📱 **Installable PWA** | Install Dwellio directly like a native app on iOS, Android, and Desktop with offline caching. |

---

## 🖥️ Experience Dwellio

<p align="center">
  <i>One household. One shared space. Everything organized.</i>
</p>

<!-- Add your application screenshots here -->
<p align="center">
  <img src="app/src/assets/hero.png" width="85%" alt="Dwellio Experience Preview" />
</p>

<p align="center">
  <sub>Dwellio Dashboard & Household Overview</sub>
</p>

---

## 🛠️ Tech Stack

Dwellio is built with modern, battle-tested technologies engineered for speed, real-time interactivity, and a seamless mobile-first experience.

| Layer | Technology | Purpose |
|:---|:---|:---|
| **Frontend Framework** | [React 19](https://react.dev/) | Component architecture & high performance UI rendering |
| **Build Tool** | [Vite 8](https://vitejs.dev/) | Lightning-fast development server & optimized production bundling |
| **Animations** | [Framer Motion](https://www.framer.com/motion/) | Fluid page transitions, micro-interactions, and modals |
| **Icons** | [Lucide React](https://lucide.dev/) | Clean, consistent UI iconography |
| **Routing** | [React Router DOM v7](https://reactrouter.com/) | Client-side routing and protected view navigation |
| **Backend Runtime** | [Node.js](https://nodejs.org/) (ESM) | Asynchronous backend JavaScript runtime |
| **API Framework** | [Express 4](https://expressjs.com/) | RESTful API architecture and route handling |
| **Database** | [MongoDB](https://www.mongodb.com/) via [Mongoose 8](https://mongoosejs.com/) | Schema-driven data storage for users, households, expenses & bills |
| **Real-Time Engine** | [Socket.io](https://socket.io/) | Bi-directional WebSocket communication for instant multi-device sync |
| **Authentication** | [JWT](https://jwt.io/) & [bcryptjs](https://www.npmjs.com/package/bcryptjs) | Stateless token authorization and secure salted password hashing |
| **Mobile Experience** | [Progressive Web App (PWA)](https://web.dev/progressive-web-apps/) | Service worker caching, offline resilience, and installability |

---

## 🏗️ Project Structure

```text
Dwellio/
├── app/                          # Frontend Application (React 19 + Vite PWA)
│   ├── public/                   # PWA Manifest, service worker (sw.js), icons
│   ├── src/
│   │   ├── assets/               # Branding graphics & hero illustrations
│   │   ├── components/
│   │   │   ├── layout/           # AppShell, bottom navigation, headers
│   │   │   └── ui/               # Modals, Avatars, Skeletons, Notifications
│   │   ├── context/              # Auth, Household, PWA, Toast, & Notification contexts
│   │   ├── pages/                # Home, Expenses, Bills, Chores, Shopping, Auth, People
│   │   ├── utils/                # API client, WebSocket helpers, currency formatters
│   │   ├── App.jsx               # Application route definitions
│   │   └── main.jsx              # React DOM bootstrap
│   ├── .env.example              # Frontend environment variables template
│   ├── .gitignore                # Frontend-specific ignore rules
│   └── package.json
│
├── backend/                      # Backend API Server (Node.js + Express + Socket.IO)
│   ├── seed/                     # Development database seeder with realistic test data
│   │   └── seed.js
│   ├── src/
│   │   ├── config/               # Database (db.js) and Environment (env.js) configs
│   │   ├── controllers/          # Business logic handlers for all endpoints
│   │   ├── middleware/           # JWT auth validation, error handling middleware
│   │   ├── models/               # Mongoose data schemas (User, Expense, Chore, Bill, etc.)
│   │   ├── routes/               # Modular Express API routes
│   │   ├── services/             # Ledger calculation, debt settlement optimization
│   │   ├── socket/               # Real-time WebSocket room subscriptions & events
│   │   └── server.js             # HTTP, Express, and Socket.IO server startup
│   ├── test/                     # Unit and integration test suites
│   ├── .env.example              # Backend environment variables template
│   ├── .gitignore                # Backend-specific ignore rules
│   └── package.json
│
├── .gitignore                    # Root monorepo Git ignore file
└── README.md                     # Main repository documentation
```

---

## 🚀 Getting Started

Follow these steps to get Dwellio up and running on your local machine.

### Prerequisites

Ensure you have installed:
- [Node.js](https://nodejs.org/) (v18.0 or newer recommended)
- [npm](https://www.npmjs.com/) or [pnpm](https://pnpm.io/)
- [MongoDB](https://www.mongodb.com/) running locally or a [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) connection URI

---

### 1. Clone the Repository

```bash
git clone https://github.com/harshil-3004/Dwelio.git
cd Dwelio
```

---

### 2. Configure & Run Backend

1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   # On Windows PowerShell:
   # Copy-Item .env.example .env
   ```

   Verify your `backend/.env` file:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/dwellio
   JWT_SECRET=your_super_secret_jwt_string_here
   JWT_EXPIRES_IN=7d
   CLIENT_URL=http://localhost:5173
   NODE_ENV=development
   ```

4. *(Optional)* Seed demo data:
   ```bash
   npm run seed
   ```

5. Start the backend development server:
   ```bash
   npm run dev
   ```
   The backend API will start at `http://localhost:5000` with live reload.

---

### 3. Configure & Run Frontend

1. Open a new terminal and navigate to the `app` directory:
   ```bash
   cd app
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. *(Optional)* Configure `.env`:
   ```bash
   cp .env.example .env
   # On Windows PowerShell:
   # Copy-Item .env.example .env
   ```
   *(Default points automatically to `http://localhost:5000/api` or your local LAN IP).*

4. Start the frontend development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## 📱 Mobile & LAN Device Testing

Dwellio is optimized for real-device testing over your local Wi-Fi:
1. Connect your smartphone and PC to the same Wi-Fi network.
2. Find your computer's local IP address (e.g., `192.168.1.50`).
3. Open `http://192.168.1.50:5173` on your phone's browser.
4. The app automatically detects the host IP and connects to the backend API without manual configuration.
5. Tap **"Install App"** or **"Add to Home Screen"** to experience Dwellio as a standalone PWA!

---

## 🗺️ Development Roadmap

- [x] Modern, responsive mobile-first UI with dark/light theme tokens
- [x] Complete REST API with Express and Mongoose schemas
- [x] Secure JWT authentication and bcrypt password protection
- [x] Household creation and onboarding via 6-digit invite code & QR Code
- [x] Shared expense tracking and automated debt settlement ledger
- [x] Bill & utility management with due date tracking
- [x] Chore management and task assignment
- [x] Real-time collaborative grocery & shopping list
- [x] Household announcements board and live activity audit log
- [x] Real-time multi-client synchronization via Socket.IO
- [x] Progressive Web App (PWA) installation and Service Worker caching
- [ ] Push notifications integration via Web Push API
- [ ] Multi-currency support and export to PDF/CSV reports

---

## 🔐 Security & Privacy

Dwellio is designed to keep household information secure:
- **Zero Secret Leakage**: Strict `.gitignore` configurations ensure all `.env` files are excluded from version control.
- **Stateless Authentication**: Validated JWT tokens with expiration handling.
- **Password Protection**: Passwords securely salted and hashed using `bcryptjs`.
- **Production Safeguards**: Server automatically refuses to start in production if critical environment variables or placeholder secrets are detected.

---

## 👨‍💻 Author

**Harshil Patel**
- GitHub: [@harshil-3004](https://github.com/harshil-3004)
- Repository: [Dwelio](https://github.com/harshil-3004/Dwelio)

---

## 🤝 Contributing

Contributions, feature requests, and suggestions are welcome!

1. Fork the repository.
2. Create your feature branch (`git checkout -b feature/AmazingFeature`).
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4. Push to the branch (`git push origin feature/AmazingFeature`).
5. Open a Pull Request.

---

## 💡 The Vision

> *Dwellio isn't just about splitting bills.*
>
> *It's about making shared living more transparent, organized, and stress-free.*
>
> *Because sharing a home should mean sharing great experiences — not arguing over expenses.*

---

<p align="center">
  <h3 align="center">🏡 Dwellio</h3>
  <strong>Live Better. Share Smarter.</strong>
  <br/><br/>
  Crafted with ❤️ by <a href="https://github.com/harshil-3004"><strong>Harshil Patel</strong></a> for better shared living.
  <br/><br/>
  <sub>© 2026 Dwellio. All rights reserved.</sub>
</p>
