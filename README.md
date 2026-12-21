# 🍱 TiffinBox — Homestyle Meals Delivered Fresh

![TiffinBox](https://img.shields.io/badge/TiffinBox-Meal%20Subscription-orange?style=for-the-badge)
![React](https://img.shields.io/badge/React-18.x-61DAFB?style=flat-square&logo=react)
![Node.js](https://img.shields.io/badge/Node.js-20.x-339933?style=flat-square&logo=node.js)
![Express](https://img.shields.io/badge/Express-4.x-000000?style=flat-square&logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Try%20User%20Demo-f97316?style=flat-square)](https://tiffinbox-five.vercel.app/?demo=user)

A full-stack mobile-first meal subscription web application. Users can view daily tiffin menus, track remaining meals, subscribe to meal plans, pause or resume daily deliveries, and review order history. Admins get a dedicated dashboard to manage users, menus, subscriptions, and orders.

> **✨ Interactive User Demo (No Backend Needed):**  
> Visit **[tiffinbox-five.vercel.app](https://tiffinbox-five.vercel.app)** and click **Try User Demo (No Login Needed)** — or open **[`?demo=user`](https://tiffinbox-five.vercel.app/?demo=user)** directly — to explore the user app (`Home`, `Plans`, `Orders`, and `Profile`) with sample data persisted in `localStorage`. Admin login remains strictly backend-authenticated.

---

## 📱 Screenshots

<table>
  <tr>
    <td align="center"><b>Login &amp; User Demo</b></td>
    <td align="center"><b>Home &amp; Today's Menu</b></td>
    <td align="center"><b>Subscription Plans</b></td>
  </tr>
  <tr>
    <td><img src="screenshots/screenshot-login.png" width="220" alt="TiffinBox Login and User Demo screen"/></td>
    <td><img src="screenshots/screenshot-home.png" width="220" alt="TiffinBox Home and Today's Menu screen"/></td>
    <td><img src="screenshots/screenshot-plans.png" width="220" alt="TiffinBox Subscription Plans screen"/></td>
  </tr>
  <tr>
    <td align="center"><b>Order History</b></td>
    <td align="center"><b>User Profile</b></td>
    <td></td>
  </tr>
  <tr>
    <td><img src="screenshots/screenshot-orders.png" width="220" alt="TiffinBox Order History screen"/></td>
    <td><img src="screenshots/screenshot-profile.png" width="220" alt="TiffinBox User Profile screen"/></td>
    <td></td>
  </tr>
</table>

---

## ✨ Features

### 👤 User App (Live + Interactive Demo Mode)
- Phone number + password authentication (JWT), plus one-click **User Demo Mode** (`?demo=user`)
- Dashboard: remaining meal count, today's menu (`Main Course`, `Side Dish`, `Bread`, `Extras`), and delivery status
- Subscription plans: 20 Meals (₹1,999), 40 Meals (₹3,499), Monthly / 60 Meals (₹4,999)
- One-tap pause or resume for today's delivery
- Order history with live status badges (`Pending`, `Preparing`, `Out for Delivery`, `Delivered`, `Skipped`, `Paused`)
- Profile page with editable name & delivery address

### 🔐 Admin Panel (Backend-Authenticated)
- Unified sign-in via the main login form (`ADMIN_USERNAME` + `ADMIN_PASSWORD` → signed JWT `isAdmin` claim)
- Dashboard stats: total users, active subscribers, total orders, recent orders
- Daily menu manager (create, update, and browse past menus)
- User & subscription management (adjust remaining meals, activate/pause plans)
- Order status updates (`pending` → `preparing` → `out_for_delivery` → `delivered`)

---

## 🏗️ Project Structure

```text
tiffinbox/
├── backend/                        # Node.js + Express + Mongoose API
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── menuController.js
│   │   ├── orderController.js
│   │   ├── paymentController.js
│   │   ├── subscriptionController.js
│   │   └── userController.js
│   ├── middleware/
│   │   └── auth.js                 # protect & adminProtect JWT middleware
│   ├── models/
│   │   ├── Menu.js
│   │   ├── Order.js
│   │   ├── Payment.js
│   │   ├── Subscription.js
│   │   └── User.js
│   ├── routes/
│   │   ├── admin.js
│   │   ├── auth.js
│   │   ├── menu.js
│   │   ├── orders.js
│   │   ├── payments.js
│   │   ├── subscriptions.js
│   │   └── users.js
│   ├── package.json
│   └── server.js
│
├── frontend/                       # React 18 (Create React App) client + Admin UI
│   ├── public/
│   │   ├── index.html
│   │   └── manifest.json
│   ├── src/
│   │   ├── context/
│   │   │   └── AuthContext.js
│   │   ├── demo/
│   │   │   └── demoData.js         # Client-side sample data & localStorage helpers
│   │   ├── pages/
│   │   │   ├── AdminDashboard.js
│   │   │   ├── AuthPage.js
│   │   │   ├── HomePage.js
│   │   │   ├── MainApp.js
│   │   │   ├── OrdersPage.js
│   │   │   ├── PlansPage.js
│   │   │   └── ProfilePage.js
│   │   ├── services/
│   │   │   └── api.js              # Axios client + User Demo Mode adapter
│   │   ├── App.js
│   │   ├── index.css
│   │   └── index.js
│   └── package.json
│
├── screenshots/                    # App screenshots displayed in README
└── package.json                    # Root convenience scripts (concurrently)
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Create React App (`react-scripts`), React Router v6, Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas (Mongoose ODM) |
| Authentication | JWT (`jsonwebtoken`) + `bcryptjs` |
| Payments | Razorpay SDK (backend payment models/routes) |

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** v18+ and **npm**
- **MongoDB Atlas** URI (only needed for full backend mode — the frontend User Demo Mode works standalone without a backend)

### 1. Clone & Install

```bash
git clone https://github.com/vybhvdev/tiffinbox.git
cd tiffinbox
npm run install:all
```

### 2. Configure Backend (`backend/.env`)

Create `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/tiffinbox?retryWrites=true&w=majority
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRES_IN=7d
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your_admin_password
FRONTEND_URL=http://localhost:3000
ADMIN_URL=http://localhost:3000
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

### 3. Run Development Servers

From the repository root:

```bash
# Run both backend (port 5000) and frontend (port 3000)
npm run dev

# Or run frontend only (works standalone in User Demo Mode)
npm run dev:frontend
```

- Frontend runs at `http://localhost:3000` (with `"proxy": "http://localhost:5000"` in `frontend/package.json`)
- Backend API runs at `http://localhost:5000/api`

---

## 🔌 API Reference

### Authentication (`/api/auth`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/register` | Register a new user | Public |
| POST | `/api/auth/login` | User or admin login (phone or `ADMIN_USERNAME`) | Public |
| POST | `/api/auth/admin-login` | Admin login | Public |
| GET | `/api/auth/me` | Get authenticated user | User |

### Users (`/api/users`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| PUT | `/api/users/profile` | Update user name and address | User |
| GET | `/api/users` | List all users | Admin |
| GET | `/api/users/stats` | User & revenue stats | Admin |
| GET | `/api/users/:id` | Get user by ID | Admin |
| PUT | `/api/users/:id` | Update user meals/plan/status | Admin |

### Menu (`/api/menu`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/menu/today` | Get today's menu | User |
| GET | `/api/menu` | List menus (latest 30) | Admin |
| POST | `/api/menu` | Create or update menu for a date | Admin |
| DELETE | `/api/menu/:id` | Delete menu entry | Admin |

### Subscriptions (`/api/subscriptions`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/subscriptions/my` | Get current user subscription | User |
| POST | `/api/subscriptions/pause` | Pause/resume delivery for a date | User |
| GET | `/api/subscriptions` | List all subscriptions | Admin |
| POST | `/api/subscriptions/admin-activate` | Activate a plan for a user | Admin |
| PUT | `/api/subscriptions/:id` | Update subscription meals/status | Admin |

### Payments — Razorpay (`/api/payments`)

Plans are priced server-side (`20meals` ₹1,999 · `40meals` ₹3,499 · `monthly` ₹4,999).
Flow: `POST /create-order` → Razorpay Checkout (`checkout.js`) → `POST /verify`
(HMAC-SHA256 signature check; plan is taken from the stored payment record, then
the subscription is activated). The key id is returned by `create-order`, so no
public env var is needed on the frontend.

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/payments/create-order` | Create a Razorpay order for a plan | User |
| POST | `/api/payments/verify` | Verify payment signature & activate plan | User |
| GET | `/api/payments/my` | Current user's payments | User |
| GET | `/api/payments` | List all payments | Admin |

### Orders & Admin (`/api/orders`, `/api/admin`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/orders/my` | Current user's order history | User |
| GET | `/api/orders` | List all orders | Admin |
| PUT | `/api/orders/:id` | Update order status | Admin |
| GET | `/api/admin/dashboard` | Admin dashboard summary | Admin |
| GET | `/api/health` | API health check | Public |

---

## 📦 Building for Production

```bash
npm run build:frontend
# Static output generated in frontend/build/
```

Deploy `frontend/build/` to any static host (Vercel, Cloudflare Pages, Netlify). In User Demo Mode, the frontend works even without a backend; when connecting a live backend, set `REACT_APP_API_URL` in the frontend build environment.

---

<p align="center">Made with ❤️ for fresh, homestyle meals delivered daily</p>
