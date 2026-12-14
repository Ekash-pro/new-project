# VoteChain — Institutional Online Voting Management Platform

VoteChain is a full-stack institutional online voting platform built with **PHP 8.2+**, **MySQL 8 / MariaDB 10.11+**, **HTML5/CSS3**, **Vanilla ES6+ JavaScript**, **Chart.js**, and **Lucide Icons**.

---

## Key Capabilities

- **Public Marketing Homepage** (`index.php`): Live platform metrics, feature breakdown, 3-step workflow, security architecture summary, FAQ, and institutional contact.
- **Role-Based Access Control (4 Roles)**:
  - **Admin** (`/admin/*`): Complete platform governance, election creation/lifecycle, voter & CSV roster management, candidate approvals, officer assignments, live monitoring, analytics, CSV exports, audit logs, and system settings.
  - **Election Officer** (`/officer/*`): Monitor assigned elections, verify voter eligibility, supervise turnout, and pause/resume authorized elections.
  - **Voter** (`/voter/*`): View eligible elections, read candidate manifestos, cast a privacy-preserving ballot with review & confirmation steps, and print participation receipts.
  - **Candidate** (`/candidate/*`): Manage candidate biography/manifesto, view assigned elections, and inspect published results.
- **Privacy-Preserving Ballot Architecture**:
  - `voter_participation` records *who* voted and issues a participation `receipt_code` with a `UNIQUE (election_id, user_id)` constraint.
  - `ballots` and `ballot_selections` store anonymous candidate selections with **no** `user_id` or `voter_id` foreign key.
  - Audit logs never store passwords, session tokens, biometric templates, or ballot selections.
- **Security Controls**:
  - `password_hash(..., PASSWORD_BCRYPT)` & `password_verify()`
  - Session regeneration (`session_regenerate_id(true)`), `HttpOnly` + `SameSite=Lax` cookies, and configurable idle timeout
  - Login attempt throttling and temporary cooldown lockout
  - CSRF tokens on all state-changing forms and JSON API calls
  - PDO prepared SQL statements and strict output escaping (`e()`)
  - Extensible WebAuthn / institutional biometric provider adapter (`includes/biometric.php`) without storing raw biometric data

---

## Technology Requirements

- **PHP**: 8.2 or later (with `pdo_mysql`, `fileinfo`, `mbstring`, `openssl`)
- **Database**: MySQL 8.0+ or MariaDB 10.11+ (included in XAMPP)
- **Web Server**: Apache (XAMPP) or PHP built-in development server

---

## Installation Instructions (Windows & XAMPP)

1. **Copy Project Files**
   Place the project folder inside `C:\xampp\htdocs\votechain` (or serve directly from your workspace folder).

2. **Configure Environment**
   Copy `.env.example` to `.env` and update your database settings if needed:
   ```ini
   APP_ENV=local
   APP_URL=http://localhost/votechain
   APP_DEBUG=false

   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_NAME=votechain
   DB_USER=root
   DB_PASS=
   ```

3. **Start Apache & MySQL**
   Open **XAMPP Control Panel** and start **Apache** and **MySQL**.

4. **Initialize Database & Seed Data**
   Run the safe setup script from PowerShell / Command Prompt:
   ```powershell
   C:\xampp\php\php.exe database\setup.php
   ```
   Or import `database/database.sql` manually via **phpMyAdmin**.

5. **Open in Browser**
   - With XAMPP Apache: `http://localhost/votechain/`
   - Or with PHP built-in server from project root:
     ```powershell
     C:\xampp\php\php.exe -S 127.0.0.1:8000
     ```
     Then visit `http://127.0.0.1:8000/`.

---

## Default Seeded Accounts (Local Evaluation)

| Role | Email | User ID | Password |
| :--- | :--- | :--- | :--- |
| Administrator | `admin@votechain.edu` | `ADM-0001` | `Admin@1234` |
| Election Officer | `officer@votechain.edu` | `OFF-0001` | `Officer@1234` |
| Voter 1 | `voter1@votechain.edu` | `VOT-1001` | `Voter@1234` |
| Voter 2 (already voted in demo election) | `voter2@votechain.edu` | `VOT-1002` | `Voter@1234` |
| Candidate | `candidate1@votechain.edu` | `CAN-2001` | `Candidate@1234` |

> **Production Note**: Change all default passwords immediately and set `APP_ENV=production` in `.env`.

---

## Scheduled Automated Alerts (Cron / Task Scheduler)

Run `database/cron_alerts.php` periodically (e.g., every 5–15 minutes via Windows Task Scheduler or cron) to trigger deduplicated notifications for election opening, closing soon, low turnout thresholds, completion, and result publication:
```powershell
C:\xampp\php\php.exe database\cron_alerts.php
```

---

## Testing Instructions

Run the automated CLI integration & security test suite:
```powershell
C:\xampp\php\php.exe tests\run_tests.php
```

To verify PHP syntax across all source files:
```powershell
Get-ChildItem -Recurse -Filter *.php | ForEach-Object { C:\xampp\php\php.exe -l $_.FullName }
```
