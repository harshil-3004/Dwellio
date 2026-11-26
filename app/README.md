# 📱 Dwellio — Frontend (PWA)

This folder contains the client-side single-page Progressive Web Application (PWA) for **Dwellio**.

## 🛠️ Tech Stack
- **Framework**: [React 19](https://react.dev/)
- **Bundler / Tooling**: [Vite](https://vitejs.dev/)
- **Styling & Icons**: Custom CSS variables + [Lucide React](https://lucide.dev/)
- **Animations**: [Framer Motion](https://www.framer.com/motion/)
- **Routing**: [React Router DOM v7](https://reactrouter.com/)
- **Real-Time Sync**: [Socket.io-client](https://socket.io/)
- **PWA**: Service Worker caching (`public/sw.js`) and Web App Manifest (`public/manifest.json`)

## 🚀 Development Setup

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Environment Configuration** *(Optional)*:
   ```bash
   cp .env.example .env
   ```
   By default, API requests point to `http://localhost:5000/api`. If you access the application via a mobile phone on your local Wi-Fi, the client dynamically resolves your host machine's IP address.

3. **Start Development Server**:
   ```bash
   npm run dev
   ```
   The application will be accessible at `http://localhost:5173`.

4. **Build for Production**:
   ```bash
   npm run build
   ```

5. **Linting**:
   ```bash
   npm run lint
   ```
