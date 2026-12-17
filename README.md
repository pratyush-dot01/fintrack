<div align="center">

# 💰 FinTrack

### A full-stack personal finance tracker built with the MERN stack

[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://mongodb.com)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=JSON%20web%20tokens&logoColor=white)](https://jwt.io)

Track your income, expenses, and budgets — all in one clean dashboard.

</div>

---

## ✨ Features

- 🔐 **User Authentication** — Secure register & login with JWT + bcrypt password hashing
- 💸 **Transaction Management** — Add, edit, and delete income & expense entries
- 🎯 **Budget Tracking** — Set monthly spending limits per category with live progress bars
- 📊 **Analytics Dashboard** — Spending breakdown pie chart & 6-month income vs expense trend
- 📱 **Mobile-First Design** — Fully responsive UI built with Tailwind CSS
- 🔒 **Data Isolation** — Every user sees only their own data

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 8, Tailwind CSS, Recharts, Lucide React, Axios |
| **Backend** | Node.js, Express.js, CORS, dotenv |
| **Database** | MongoDB, Mongoose |
| **Security** | JWT (jsonwebtoken), bcryptjs |

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) v18 or higher
- [MongoDB](https://www.mongodb.com/try/download/community) (local) **or** a free [MongoDB Atlas](https://cloud.mongodb.com) cluster

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/fintrack.git
cd fintrack
```

### 2. Install all dependencies

```bash
npm run install:all
```

> This installs root, server, and client dependencies in one command.

### 3. Configure environment variables

```bash
cp server/.env.example server/.env
```

Open `server/.env` and fill in your values:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/fintrack
JWT_SECRET=your_strong_random_secret_here
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
```

### 4. Run the app

```bash
npm run dev
```

This starts both servers concurrently:

```
[server] ✅  MongoDB connected
[server] 🚀  Server running on http://localhost:5000
[client] ➜  Local: http://localhost:5173/
```

Open **http://localhost:5173** in your browser.

---

## 📁 Project Structure

```
fintrack/
├── package.json              # Root — runs both servers with concurrently
│
├── server/                   # Express API
│   ├── .env.example
│   └── src/
│       ├── index.js          # Entry point — Express app + MongoDB connection
│       ├── models/
│       │   ├── User.js       # Schema + bcrypt pre-save hook
│       │   ├── Transaction.js
│       │   └── Budget.js
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── transactionController.js
│       │   ├── budgetController.js
│       │   └── analyticsController.js
│       ├── routes/
│       │   ├── auth.js
│       │   ├── transactions.js
│       │   ├── budgets.js
│       │   └── analytics.js
│       └── middleware/
│           └── auth.js       # JWT verification middleware
│
└── client/                   # React + Vite frontend
    └── src/
        ├── api/              # Axios instance + API service functions
        ├── context/          # AuthContext (global auth state)
        ├── utils/            # Formatters, constants, chart colors
        ├── components/       # Reusable UI components
        │   ├── Navbar.jsx
        │   ├── MetricCard.jsx
        │   ├── SpendingChart.jsx
        │   ├── TrendChart.jsx
        │   ├── TransactionTable.jsx
        │   ├── TransactionModal.jsx
        │   ├── BudgetCard.jsx
        │   └── BudgetModal.jsx
        └── pages/
            ├── Login.jsx
            ├── Register.jsx
            └── Dashboard.jsx
```

---

## 🔌 API Reference

All protected routes require:
```
Authorization: Bearer <token>
```

### Auth
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Create a new account |
| `POST` | `/api/auth/login` | Public | Login and receive JWT |
| `GET` | `/api/auth/me` | 🔒 Private | Get current user profile |

### Transactions
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/transactions` | 🔒 Private | List transactions (filter + paginate) |
| `POST` | `/api/transactions` | 🔒 Private | Create a transaction |
| `PUT` | `/api/transactions/:id` | 🔒 Private | Update a transaction |
| `DELETE` | `/api/transactions/:id` | 🔒 Private | Delete a transaction |

### Budgets
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/budgets` | 🔒 Private | List budgets with live spent amount |
| `POST` | `/api/budgets` | 🔒 Private | Create a budget |
| `PUT` | `/api/budgets/:id` | 🔒 Private | Update a budget |
| `DELETE` | `/api/budgets/:id` | 🔒 Private | Delete a budget |

### Analytics
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/analytics/summary` | 🔒 Private | Income, expenses, balance, category breakdown, 6-month trend |

---

## ⚙️ Environment Variables

| Variable | Description | Required |
|---|---|---|
| `PORT` | Express server port (default: `5000`) | ✅ |
| `MONGO_URI` | MongoDB connection string | ✅ |
| `JWT_SECRET` | Secret key for signing JWT tokens | ✅ |
| `NODE_ENV` | `development` or `production` | ✅ |
| `CLIENT_ORIGIN` | Frontend URL for CORS (default: `http://localhost:5173`) | ✅ |

---

## 📦 Available Scripts

From the **project root** (`/fintrack`):

| Script | Description |
|---|---|
| `npm run dev` | Start both frontend & backend concurrently |
| `npm run build` | Build the React app for production |
| `npm run install:all` | Install dependencies for root, server & client |

---

## 🔒 Security Highlights

- Passwords are **never stored in plain text** — bcrypt with 12 salt rounds
- JWT tokens expire after **7 days** and are verified on every protected request
- All database queries are **scoped to the authenticated user** — no cross-user data leaks
- Sensitive config lives in **`.env`** which is `.gitignored`

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

<div align="center">
  Built with ❤️ using the MERN Stack
</div>
