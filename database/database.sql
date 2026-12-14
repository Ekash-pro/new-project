-- ============================================================================
-- VoteChain - Institutional Online Voting Management Platform
-- Complete MySQL 8 / MariaDB 10.11+ Compatible Database Schema & Seed Data
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `votechain`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `votechain`;

-- 1. ROLES
CREATE TABLE IF NOT EXISTS `roles` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(32) NOT NULL,
  `name` VARCHAR(64) NOT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. DEPARTMENTS
CREATE TABLE IF NOT EXISTS `departments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(20) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_departments_code` (`code`),
  UNIQUE KEY `uq_departments_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. USERS
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_id` INT UNSIGNED NOT NULL,
  `department_id` INT UNSIGNED DEFAULT NULL,
  `user_code` VARCHAR(32) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `class_group` VARCHAR(80) DEFAULT NULL,
  `avatar_path` VARCHAR(255) DEFAULT NULL,
  `account_status` ENUM('active', 'pending', 'suspended', 'inactive') NOT NULL DEFAULT 'pending',
  `verification_status` ENUM('verified', 'unverified', 'rejected') NOT NULL DEFAULT 'unverified',
  `biometric_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `biometric_ref` VARCHAR(128) DEFAULT NULL,
  `last_login_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  UNIQUE KEY `uq_users_code` (`user_code`),
  KEY `idx_users_role` (`role_id`),
  KEY `idx_users_dept` (`department_id`),
  KEY `idx_users_status` (`account_status`, `verification_status`),
  CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_users_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. VOTER PROFILES
CREATE TABLE IF NOT EXISTS `voter_profiles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `voter_identifier` VARCHAR(40) NOT NULL,
  `department_id` INT UNSIGNED DEFAULT NULL,
  `class_group` VARCHAR(80) DEFAULT NULL,
  `eligibility_status` ENUM('eligible', 'ineligible', 'pending_review') NOT NULL DEFAULT 'pending_review',
  `registration_source` ENUM('self', 'admin', 'csv_import') NOT NULL DEFAULT 'self',
  `registered_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `verified_by` BIGINT UNSIGNED DEFAULT NULL,
  `verified_at` DATETIME DEFAULT NULL,
  `notes` VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_voter_user` (`user_id`),
  UNIQUE KEY `uq_voter_identifier` (`voter_identifier`),
  KEY `idx_voter_dept_class` (`department_id`, `class_group`),
  KEY `idx_voter_eligibility` (`eligibility_status`),
  CONSTRAINT `fk_voter_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_voter_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_voter_verified_by` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. CANDIDATE PROFILES
CREATE TABLE IF NOT EXISTS `candidate_profiles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `candidate_code` VARCHAR(32) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `department_id` INT UNSIGNED DEFAULT NULL,
  `class_group` VARCHAR(80) DEFAULT NULL,
  `position_title` VARCHAR(120) NOT NULL,
  `photo_path` VARCHAR(255) DEFAULT NULL,
  `short_bio` TEXT DEFAULT NULL,
  `manifesto` LONGTEXT DEFAULT NULL,
  `approval_status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  `approved_by` BIGINT UNSIGNED DEFAULT NULL,
  `approved_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_candidate_code` (`candidate_code`),
  KEY `idx_candidate_user` (`user_id`),
  KEY `idx_candidate_dept` (`department_id`),
  KEY `idx_candidate_status` (`approval_status`),
  CONSTRAINT `fk_candidate_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_candidate_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_candidate_approved_by` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. ELECTIONS
CREATE TABLE IF NOT EXISTS `elections` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `election_code` VARCHAR(32) NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'General',
  `instructions` TEXT DEFAULT NULL,
  `eligible_group` VARCHAR(120) NOT NULL DEFAULT 'All Verified Voters',
  `eligible_department_id` INT UNSIGNED DEFAULT NULL,
  `eligible_class_group` VARCHAR(80) DEFAULT NULL,
  `max_selections` INT UNSIGNED NOT NULL DEFAULT 1,
  `start_at` DATETIME NOT NULL,
  `end_at` DATETIME NOT NULL,
  `status` ENUM('draft', 'scheduled', 'active', 'paused', 'completed', 'archived') NOT NULL DEFAULT 'draft',
  `result_policy` ENUM('after_close', 'manual_publish', 'scheduled_release') NOT NULL DEFAULT 'after_close',
  `results_release_at` DATETIME DEFAULT NULL,
  `results_published` TINYINT(1) NOT NULL DEFAULT 0,
  `results_published_at` DATETIME DEFAULT NULL,
  `results_locked` TINYINT(1) NOT NULL DEFAULT 0,
  `allow_live_counts` TINYINT(1) NOT NULL DEFAULT 0,
  `low_turnout_threshold` DECIMAL(5,2) NOT NULL DEFAULT 25.00,
  `created_by` BIGINT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_election_code` (`election_code`),
  KEY `idx_elections_status_time` (`status`, `start_at`, `end_at`),
  KEY `idx_elections_dept` (`eligible_department_id`),
  CONSTRAINT `fk_elections_dept` FOREIGN KEY (`eligible_department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_elections_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. ELECTION CANDIDATES
CREATE TABLE IF NOT EXISTS `election_candidates` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `election_id` BIGINT UNSIGNED NOT NULL,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `ballot_order` INT UNSIGNED NOT NULL DEFAULT 1,
  `position_label` VARCHAR(120) DEFAULT NULL,
  `status` ENUM('active', 'withdrawn') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_election_candidate` (`election_id`, `candidate_id`),
  KEY `idx_ec_election` (`election_id`),
  KEY `idx_ec_candidate` (`candidate_id`),
  CONSTRAINT `fk_ec_election` FOREIGN KEY (`election_id`) REFERENCES `elections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ec_candidate` FOREIGN KEY (`candidate_id`) REFERENCES `candidate_profiles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. ELECTION OFFICERS ASSIGNMENT
CREATE TABLE IF NOT EXISTS `election_officers` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `election_id` BIGINT UNSIGNED NOT NULL,
  `officer_user_id` BIGINT UNSIGNED NOT NULL,
  `can_manage_voters` TINYINT(1) NOT NULL DEFAULT 1,
  `can_pause_election` TINYINT(1) NOT NULL DEFAULT 0,
  `assigned_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_election_officer` (`election_id`, `officer_user_id`),
  CONSTRAINT `fk_eo_election` FOREIGN KEY (`election_id`) REFERENCES `elections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_eo_user` FOREIGN KEY (`officer_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. ELECTION VOTER ELIGIBILITY
CREATE TABLE IF NOT EXISTS `election_voter_eligibility` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `election_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `is_eligible` TINYINT(1) NOT NULL DEFAULT 1,
  `assigned_by` BIGINT UNSIGNED DEFAULT NULL,
  `assigned_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_eve_election_user` (`election_id`, `user_id`),
  KEY `idx_eve_user` (`user_id`),
  CONSTRAINT `fk_eve_election` FOREIGN KEY (`election_id`) REFERENCES `elections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_eve_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_eve_assigned_by` FOREIGN KEY (`assigned_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. VOTER PARTICIPATION (Separated from ballots - proves participation without storing choices)
CREATE TABLE IF NOT EXISTS `voter_participation` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `election_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `receipt_code` VARCHAR(64) NOT NULL,
  `participated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ip_hash` VARCHAR(64) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_vp_election_user` (`election_id`, `user_id`),
  UNIQUE KEY `uq_vp_receipt` (`receipt_code`),
  KEY `idx_vp_participated_at` (`participated_at`),
  CONSTRAINT `fk_vp_election` FOREIGN KEY (`election_id`) REFERENCES `elections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_vp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. BALLOTS (Anonymous - NO user_id or voter reference)
CREATE TABLE IF NOT EXISTS `ballots` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `election_id` BIGINT UNSIGNED NOT NULL,
  `ballot_token` CHAR(64) NOT NULL,
  `is_valid` TINYINT(1) NOT NULL DEFAULT 1,
  `submitted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ballot_token` (`ballot_token`),
  KEY `idx_ballots_election` (`election_id`, `is_valid`),
  CONSTRAINT `fk_ballots_election` FOREIGN KEY (`election_id`) REFERENCES `elections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. BALLOT SELECTIONS (Anonymous choices linked only to ballot_id)
CREATE TABLE IF NOT EXISTS `ballot_selections` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ballot_id` BIGINT UNSIGNED NOT NULL,
  `election_id` BIGINT UNSIGNED NOT NULL,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ballot_candidate` (`ballot_id`, `candidate_id`),
  KEY `idx_bs_election_candidate` (`election_id`, `candidate_id`),
  CONSTRAINT `fk_bs_ballot` FOREIGN KEY (`ballot_id`) REFERENCES `ballots` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_bs_election` FOREIGN KEY (`election_id`) REFERENCES `elections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_bs_candidate` FOREIGN KEY (`candidate_id`) REFERENCES `candidate_profiles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. ELECTION RESULTS (Snapshot upon publication / finalization)
CREATE TABLE IF NOT EXISTS `election_results` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `election_id` BIGINT UNSIGNED NOT NULL,
  `candidate_id` BIGINT UNSIGNED NOT NULL,
  `vote_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `vote_percentage` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `rank_order` INT UNSIGNED NOT NULL DEFAULT 1,
  `is_winner` TINYINT(1) NOT NULL DEFAULT 0,
  `published_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_result_election_candidate` (`election_id`, `candidate_id`),
  KEY `idx_er_election` (`election_id`),
  CONSTRAINT `fk_er_election` FOREIGN KEY (`election_id`) REFERENCES `elections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_er_candidate` FOREIGN KEY (`candidate_id`) REFERENCES `candidate_profiles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `election_id` BIGINT UNSIGNED DEFAULT NULL,
  `type` VARCHAR(50) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `message` TEXT NOT NULL,
  `severity` ENUM('info', 'success', 'warning', 'danger') NOT NULL DEFAULT 'info',
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `read_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notif_user_read` (`user_id`, `is_read`, `created_at`),
  KEY `idx_notif_type` (`type`),
  CONSTRAINT `fk_notif_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_notif_election` FOREIGN KEY (`election_id`) REFERENCES `elections` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. AUDIT LOGS (Append-only at application layer; never stores secrets or ballot choices)
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `action_type` VARCHAR(80) NOT NULL,
  `entity_type` VARCHAR(60) DEFAULT NULL,
  `entity_id` VARCHAR(64) DEFAULT NULL,
  `details` VARCHAR(500) DEFAULT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `user_agent` VARCHAR(255) DEFAULT NULL,
  `status` ENUM('success', 'failure', 'warning') NOT NULL DEFAULT 'success',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_user` (`user_id`),
  KEY `idx_audit_action` (`action_type`, `created_at`),
  KEY `idx_audit_entity` (`entity_type`, `entity_id`),
  CONSTRAINT `fk_audit_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. SYSTEM SETTINGS
CREATE TABLE IF NOT EXISTS `system_settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category` VARCHAR(60) NOT NULL,
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` TEXT DEFAULT NULL,
  `value_type` ENUM('string', 'integer', 'boolean', 'json') NOT NULL DEFAULT 'string',
  `description` VARCHAR(255) DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED DEFAULT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_setting_key` (`setting_key`),
  KEY `idx_setting_cat` (`category`),
  CONSTRAINT `fk_setting_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. PASSWORD RESET TOKENS
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_prt_hash` (`token_hash`),
  KEY `idx_prt_user` (`user_id`),
  CONSTRAINT `fk_prt_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. LOGIN ATTEMPTS (Brute-force throttling & cooldown)
CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `identifier` VARCHAR(160) NOT NULL,
  `ip_address` VARCHAR(45) NOT NULL,
  `attempted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `is_success` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_la_identifier_time` (`identifier`, `attempted_at`),
  KEY `idx_la_ip_time` (`ip_address`, `attempted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. NOTIFICATION RULES
CREATE TABLE IF NOT EXISTS `notification_rules` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `rule_key` VARCHAR(64) NOT NULL,
  `rule_name` VARCHAR(120) NOT NULL,
  `is_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `threshold_value` INT DEFAULT NULL,
  `email_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_nr_key` (`rule_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. ALERT HISTORY (Prevents duplicate alert spam)
CREATE TABLE IF NOT EXISTS `alert_history` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `election_id` BIGINT UNSIGNED NOT NULL,
  `rule_key` VARCHAR(64) NOT NULL,
  `dispatched_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_alert_dedupe` (`election_id`, `rule_key`),
  CONSTRAINT `fk_ah_election` FOREIGN KEY (`election_id`) REFERENCES `elections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. WEBAUTHN CREDENTIALS (Extensible biometric/passkey layer; stores only public credential IDs)
CREATE TABLE IF NOT EXISTS `webauthn_credentials` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `credential_id` VARCHAR(255) NOT NULL,
  `device_label` VARCHAR(100) NOT NULL DEFAULT 'Security Key / Passkey',
  `provider_name` VARCHAR(64) NOT NULL DEFAULT 'webauthn_local',
  `sign_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_used_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_wa_cred` (`credential_id`),
  KEY `idx_wa_user` (`user_id`),
  CONSTRAINT `fk_wa_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- SEED DATA
-- ============================================================================

INSERT INTO `roles` (`id`, `slug`, `name`, `description`) VALUES
(1, 'admin', 'Administrator', 'Full institutional platform administration and audit governance'),
(2, 'election_officer', 'Election Officer', 'Monitors assigned elections, verifies voter eligibility, and tracks turnout'),
(3, 'voter', 'Voter', 'Eligible institutional voter casting ballots and viewing published results'),
(4, 'candidate', 'Candidate', 'Approved election nominee managing public candidate profile and manifesto')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

INSERT INTO `departments` (`id`, `code`, `name`, `description`) VALUES
(1, 'CS', 'Computer Science & Engineering', 'Faculty of Computing, AI, and Software Systems'),
(2, 'BA', 'Business Administration', 'School of Management, Finance, and Economics'),
(3, 'EE', 'Electrical & Electronics', 'Department of Power Systems and Robotics'),
(4, 'LS', 'Law & Governance', 'School of Institutional Policy and Legal Studies'),
(5, 'HS', 'Health Sciences', 'Faculty of Medicine and Public Health')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- Demo accounts (passwords hashed via PHP password_hash PASSWORD_BCRYPT):
-- Admin:     admin@votechain.edu      / Admin@1234
-- Officer:   officer@votechain.edu    / Officer@1234
-- Voter 1:   voter1@votechain.edu     / Voter@1234
-- Voter 2:   voter2@votechain.edu     / Voter@1234
-- Voter 3:   voter3@votechain.edu     / Voter@1234
-- Voter 4:   voter4@votechain.edu     / Voter@1234
-- Candidate: candidate1@votechain.edu / Candidate@1234
INSERT INTO `users` (`id`, `role_id`, `department_id`, `user_code`, `full_name`, `email`, `password_hash`, `class_group`, `account_status`, `verification_status`, `last_login_at`) VALUES
(1, 1, 1, 'ADM-0001', 'Elena Vance', 'admin@votechain.edu', '$2y$12$8zIMiCU76Z.w1tuTXiGkR.7PN8QBVhAPbP/vKz4SMALxFGUQ1ZZV6', 'Governance Board', 'active', 'verified', NOW()),
(2, 2, 4, 'OFF-0001', 'Marcus Thorne', 'officer@votechain.edu', '$2y$12$qttVJ5NLrBt8khzsIVXwH.NZtVihTzynWAUZP..v9MLyFXSjKVY6i', 'Election Commission', 'active', 'verified', NOW()),
(3, 3, 1, 'VOT-1001', 'Aarav Sharma', 'voter1@votechain.edu', '$2y$12$dYZBo6Wy2huZyaENBbW6p.ZK0nNb./bs9DtwbqTdBZD7ILN3M1/IS', 'CS-2026-A', 'active', 'verified', NULL),
(4, 3, 2, 'VOT-1002', 'Sofia Chen', 'voter2@votechain.edu', '$2y$12$dYZBo6Wy2huZyaENBbW6p.ZK0nNb./bs9DtwbqTdBZD7ILN3M1/IS', 'BA-2026-B', 'active', 'verified', NULL),
(5, 3, 3, 'VOT-1003', 'Liam OConnor', 'voter3@votechain.edu', '$2y$12$dYZBo6Wy2huZyaENBbW6p.ZK0nNb./bs9DtwbqTdBZD7ILN3M1/IS', 'EE-2026-A', 'active', 'verified', NULL),
(6, 3, 1, 'VOT-1004', 'Maya Lin', 'voter4@votechain.edu', '$2y$12$dYZBo6Wy2huZyaENBbW6p.ZK0nNb./bs9DtwbqTdBZD7ILN3M1/IS', 'CS-2026-A', 'active', 'verified', NULL),
(7, 4, 1, 'CAN-2001', 'Dr. Priya Nair', 'candidate1@votechain.edu', '$2y$12$RjMOEH.fOIQSW/BEnI0bzOqzW8Yc.XikQXdhuVJ8xj7H7I.A4MWyy', 'Faculty Senate', 'active', 'verified', NULL)
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

INSERT INTO `voter_profiles` (`user_id`, `voter_identifier`, `department_id`, `class_group`, `eligibility_status`, `registration_source`, `verified_by`, `verified_at`) VALUES
(3, 'VOT-1001', 1, 'CS-2026-A', 'eligible', 'admin', 1, NOW()),
(4, 'VOT-1002', 2, 'BA-2026-B', 'eligible', 'admin', 1, NOW()),
(5, 'VOT-1003', 3, 'EE-2026-A', 'eligible', 'admin', 1, NOW()),
(6, 'VOT-1004', 1, 'CS-2026-A', 'eligible', 'admin', 1, NOW())
ON DUPLICATE KEY UPDATE `eligibility_status` = VALUES(`eligibility_status`);

INSERT INTO `candidate_profiles` (`id`, `user_id`, `candidate_code`, `full_name`, `department_id`, `class_group`, `position_title`, `short_bio`, `manifesto`, `approval_status`, `approved_by`, `approved_at`) VALUES
(1, 7, 'CAN-2001', 'Dr. Priya Nair', 1, 'Faculty Senate', 'Student Council President', '10+ years leading digital infrastructure and open curriculum initiatives.', '1. Transparent annual budget tracking.\n2. 24/7 research lab access across engineering blocks.\n3. Dedicated mental health & career mentorship pods.', 'approved', 1, NOW()),
(2, NULL, 'CAN-2002', 'Julian Mercer', 2, 'MBA-2026', 'Student Council President', 'Former Finance Society chair focused on campus sustainability and clubs funding.', '1. Green campus solar & zero-waste initiative.\n2. Simplified grants for student startups.\n3. Cross-department career summit.', 'approved', 1, NOW()),
(3, NULL, 'CAN-2003', 'Nadia Al-Mansoor', 4, 'LLB-2026', 'Student Council President', 'Advocate for transparent academic governance and student housing reforms.', '1. Fair housing lease standards.\n2. Open town-hall governance forums.\n3. Expanded legal & academic aid clinic.', 'approved', 1, NOW()),
(4, NULL, 'CAN-2004', 'Ethan Brooks', 3, 'EE-2026-A', 'Academic Board Representative', 'Robotics team lead pushing for modern hardware prototyping grants.', '1. Annual hardware innovation fund.\n2. Flexible cross-faculty electives.', 'approved', 1, NOW()),
(5, NULL, 'CAN-2005', 'Chloe Park', 5, 'HS-2026', 'Academic Board Representative', 'Public health researcher championing interdisciplinary lab fellowships.', '1. Paid summer research stipends.\n2. Modernized library & study pods.', 'approved', 1, NOW())
ON DUPLICATE KEY UPDATE `approval_status` = VALUES(`approval_status`);

-- Active Election (running right now: started 2 days ago, ends in 5 days)
INSERT INTO `elections` (`id`, `election_code`, `title`, `description`, `category`, `instructions`, `eligible_group`, `max_selections`, `start_at`, `end_at`, `status`, `result_policy`, `results_published`, `allow_live_counts`, `low_turnout_threshold`, `created_by`) VALUES
(1, 'ELC-2026-01', '2026 Institutional Student Council Presidential Election', 'Annual campus-wide election to select the Student Council President for the 2026-2027 academic governance cycle.', 'Student Governance', 'Review each candidate manifesto carefully. You may select exactly ONE candidate. Once cast, ballots are anonymized and cannot be modified.', 'All Verified Voters', 1, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_ADD(NOW(), INTERVAL 5 DAY), 'active', 'after_close', 0, 0, 30.00, 1),
(2, 'ELC-2026-02', 'Academic Senate & Innovation Board Referendum', 'Selection of Academic Board Representatives across STEM and Health Sciences faculties.', 'Academic Board', 'Select up to 2 representatives to serve on the Academic Innovation Committee.', 'STEM & Health Sciences', 2, DATE_ADD(NOW(), INTERVAL 3 DAY), DATE_ADD(NOW(), INTERVAL 10 DAY), 'scheduled', 'after_close', 0, 0, 25.00, 1),
(3, 'ELC-2025-09', '2025 Annual Senate Governance Poll', 'Completed institutional governance election with audited and published results.', 'Faculty Senate', 'Completed historical election.', 'All Verified Voters', 1, DATE_SUB(NOW(), INTERVAL 40 DAY), DATE_SUB(NOW(), INTERVAL 33 DAY), 'completed', 'after_close', 1, 0, 25.00, 1)
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`);

-- Assign candidates to elections
INSERT INTO `election_candidates` (`election_id`, `candidate_id`, `ballot_order`, `position_label`, `status`) VALUES
(1, 1, 1, 'Student Council President', 'active'),
(1, 2, 2, 'Student Council President', 'active'),
(1, 3, 3, 'Student Council President', 'active'),
(2, 4, 1, 'Academic Board Representative', 'active'),
(2, 5, 2, 'Academic Board Representative', 'active'),
(3, 1, 1, 'Senate Chair', 'active'),
(3, 2, 2, 'Senate Chair', 'active')
ON DUPLICATE KEY UPDATE `ballot_order` = VALUES(`ballot_order`);

-- Assign election officer to Elections 1 & 2
INSERT INTO `election_officers` (`election_id`, `officer_user_id`, `can_manage_voters`, `can_pause_election`) VALUES
(1, 2, 1, 1),
(2, 2, 1, 0)
ON DUPLICATE KEY UPDATE `can_manage_voters` = VALUES(`can_manage_voters`);

-- Assign voter eligibility
INSERT INTO `election_voter_eligibility` (`election_id`, `user_id`, `is_eligible`, `assigned_by`) VALUES
(1, 3, 1, 1), (1, 4, 1, 1), (1, 5, 1, 1), (1, 6, 1, 1),
(2, 3, 1, 1), (2, 5, 1, 1), (2, 6, 1, 1),
(3, 3, 1, 1), (3, 4, 1, 1), (3, 5, 1, 1), (3, 6, 1, 1)
ON DUPLICATE KEY UPDATE `is_eligible` = VALUES(`is_eligible`);

-- Sample participation & anonymous ballots for Election 1 (voter2 already voted) and Election 3 (completed)
INSERT INTO `voter_participation` (`election_id`, `user_id`, `receipt_code`, `participated_at`) VALUES
(1, 4, 'VC-RCPT-8A91-44F2', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(3, 3, 'VC-RCPT-3019-AA11', DATE_SUB(NOW(), INTERVAL 36 DAY)),
(3, 4, 'VC-RCPT-3019-BB22', DATE_SUB(NOW(), INTERVAL 35 DAY)),
(3, 5, 'VC-RCPT-3019-CC33', DATE_SUB(NOW(), INTERVAL 34 DAY))
ON DUPLICATE KEY UPDATE `receipt_code` = VALUES(`receipt_code`);

INSERT INTO `ballots` (`id`, `election_id`, `ballot_token`, `is_valid`, `submitted_at`) VALUES
(1, 1, 'e1b9a2f391c8d7710022a11c34f8e9011223344556677889900aabbccddeeff1', 1, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 3, 'a3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2', 1, DATE_SUB(NOW(), INTERVAL 36 DAY)),
(3, 3, 'b4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3', 1, DATE_SUB(NOW(), INTERVAL 35 DAY)),
(4, 3, 'c5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4', 1, DATE_SUB(NOW(), INTERVAL 34 DAY))
ON DUPLICATE KEY UPDATE `is_valid` = VALUES(`is_valid`);

INSERT INTO `ballot_selections` (`ballot_id`, `election_id`, `candidate_id`) VALUES
(1, 1, 1),
(2, 3, 1),
(3, 3, 1),
(4, 3, 2)
ON DUPLICATE KEY UPDATE `candidate_id` = VALUES(`candidate_id`);

INSERT INTO `election_results` (`election_id`, `candidate_id`, `vote_count`, `vote_percentage`, `rank_order`, `is_winner`, `published_at`) VALUES
(3, 1, 2, 66.67, 1, 1, DATE_SUB(NOW(), INTERVAL 32 DAY)),
(3, 2, 1, 33.33, 2, 0, DATE_SUB(NOW(), INTERVAL 32 DAY))
ON DUPLICATE KEY UPDATE `vote_count` = VALUES(`vote_count`);

-- Default System Settings
INSERT INTO `system_settings` (`category`, `setting_key`, `setting_value`, `value_type`, `description`) VALUES
('general', 'platform_name', 'VoteChain', 'string', 'Public application name'),
('general', 'timezone', 'UTC', 'string', 'Default institutional timezone'),
('institution', 'institution_name', 'Global Institute of Technology & Governance', 'string', 'Full legal institution title'),
('institution', 'support_email', 'elections@votechain.edu', 'string', 'Official election helpdesk email'),
('branding', 'primary_color', '#101828', 'string', 'Primary Deep Navy brand token'),
('branding', 'accent_color', '#4F46E5', 'string', 'Secondary Indigo accent token'),
('security', 'max_login_attempts', '5', 'integer', 'Maximum failed login attempts before cooldown'),
('security', 'lockout_minutes', '15', 'integer', 'Cooldown duration in minutes after max failures'),
('security', 'session_timeout_minutes', '45', 'integer', 'Idle session expiration timeout in minutes'),
('authentication', 'require_admin_approval', '1', 'boolean', 'Require admin approval for self-registered voters'),
('authentication', 'biometric_provider_enabled', '0', 'boolean', 'Enable optional WebAuthn / institutional biometric verification'),
('authentication', 'biometric_provider_name', 'webauthn_local', 'string', 'Configured biometric verification provider adapter'),
('notifications', 'email_notifications_enabled', '0', 'boolean', 'Enable outbound SMTP/mail notifications when configured'),
('notifications', 'low_turnout_alert_threshold', '30', 'integer', 'Default turnout percentage threshold for automated warnings'),
('election_defaults', 'default_max_selections', '1', 'integer', 'Default maximum selections per ballot'),
('result_publication', 'default_result_policy', 'after_close', 'string', 'Default results release policy'),
('backup', 'last_backup_at', '', 'string', 'Timestamp of last verified database export')
ON DUPLICATE KEY UPDATE `setting_value` = VALUES(`setting_value`);

INSERT INTO `notification_rules` (`rule_key`, `rule_name`, `is_enabled`, `threshold_value`, `email_enabled`) VALUES
('election_started', 'Notify eligible voters when an election opens', 1, NULL, 0),
('election_ending_soon', 'Notify voters before election closing (hours)', 1, 24, 0),
('low_turnout', 'Alert admins/officers when turnout drops below (%)', 1, 30, 0),
('election_completed', 'Notify admins when an election completes', 1, NULL, 0),
('results_published', 'Notify eligible users when results are published', 1, NULL, 0)
ON DUPLICATE KEY UPDATE `rule_name` = VALUES(`rule_name`);

INSERT INTO `notifications` (`user_id`, `election_id`, `type`, `title`, `message`, `severity`, `is_read`) VALUES
(1, 1, 'election_started', 'Election Now Active', '2026 Institutional Student Council Presidential Election is live and accepting ballots.', 'success', 0),
(1, 1, 'low_turnout', 'Turnout Monitoring Active', 'Current turnout for ELC-2026-01 is 25.0% (below 30% target).', 'warning', 0),
(2, 1, 'election_started', 'Assigned Election Active', 'You are assigned as Election Officer for ELC-2026-01.', 'info', 0),
(3, 1, 'election_started', 'Ballot Open: Student Council President', 'You are eligible to vote in the 2026 Student Council Presidential Election.', 'info', 0),
(7, 3, 'results_published', '2025 Senate Poll Results Published', 'Final verified results for 2025 Annual Senate Governance Poll are now available.', 'success', 0);

INSERT INTO `audit_logs` (`user_id`, `action_type`, `entity_type`, `entity_id`, `details`, `ip_address`, `status`) VALUES
(1, 'ELECTION_CREATED', 'election', '1', 'Created 2026 Institutional Student Council Presidential Election', '127.0.0.1', 'success'),
(1, 'ELECTION_PUBLISHED', 'election', '1', 'Published ELC-2026-01 to active voting status', '127.0.0.1', 'success'),
(1, 'CANDIDATE_APPROVED', 'candidate', '1', 'Approved candidate Dr. Priya Nair', '127.0.0.1', 'success'),
(1, 'RESULTS_PUBLISHED', 'election', '3', 'Published final verified results for ELC-2025-09', '127.0.0.1', 'success');

SET FOREIGN_KEY_CHECKS = 1;
