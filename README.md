# VoteChain — Institutional Online Voting Platform (Next.js + React + MySQL)

VoteChain is a full-stack institutional online voting management platform built with **Next.js 15 (App Router + API Routes)**, **React 19**, **TypeScript**, **MySQL 8 / MariaDB 10.11+ (`mysql2`)**, **Chart.js**, and **Lucide React**.

---

## Key Features

- **Dedicated Role-Enforced Login Portals & One-Click Demo Login**:
  - Unified Portal: `/login`
  - User / Voter Login: `/voter/login`
  - Candidate Login: `/candidate/login`
  - Admin Login: `/admin/login`
  - Election Officer Login: `/officer/login`
- **Role-Based Portals**:
  - **Admin** (`/admin/*`): Dashboard overview, Election Management, Create/Edit Election, Voter Management & CSV Import, Candidate Management, Election Officers, Real-Time Monitoring, Results, Analytics & CSV Export, Notification Rules, Audit Logs, System Settings & SQL Backup.
  - **Election Officer** (`/officer/*`): Assigned elections, voter eligibility verification, live turnout monitoring, published results.
  - **Voter** (`/voter/*`): Eligible elections, distraction-free ballot booth with review & explicit confirmation, participation receipt, published results.
  - **Candidate** (`/candidate/*`): Candidate profile/manifesto editor, assigned elections, published results, announcements.
- **Privacy-Preserving Ballot Architecture**:
  - `voter_participation` tracks eligibility & participation receipts with `UNIQUE (election_id, user_id)`.
  - `ballots` and `ballot_selections` store anonymous candidate choices with **no** `user_id` or `voter_id` foreign key.

---

## Requirements

- **Node.js**: 20+ (tested on Node `v26.13.1`)
- **MySQL / MariaDB**: MySQL 8.0+ or MariaDB 10.11+ (e.g. XAMPP MySQL)

---

## Setup & Running Locally

1. **Install Dependencies**
   ```powershell
   npm install
   ```

2. **Configure Environment**
   Copy `.env.example` to `.env.local` and verify your MySQL credentials (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `AUTH_SECRET`).

3. **Start MySQL & Initialize Database**
   ```powershell
   npm run db:setup
   ```

4. **Run Development or Production Server**
   ```powershell
   npm run dev
   ```
   Or build and run production:
   ```powershell
   npm run build
   npm run start
   ```
   Open http://127.0.0.1:3000/ in your browser.

---

## Default Seeded Demo Accounts (Local Evaluation)

| Role | Portal URL | Email | Password |
| :--- | :--- | :--- | :--- |
| Administrator | `/admin/login` | `admin@votechain.edu` | `Admin@1234` |
| Election Officer | `/officer/login` | `officer@votechain.edu` | `Officer@1234` |
| Voter 1 | `/voter/login` | `voter1@votechain.edu` | `Voter@1234` |
| Voter 2 | `/voter/login` | `voter2@votechain.edu` | `Voter@1234` |
| Candidate | `/candidate/login` | `candidate1@votechain.edu` | `Candidate@1234` |

---

## Testing

With MySQL and the Next.js server running (`http://127.0.0.1:3000`):
```powershell
npm test
```
