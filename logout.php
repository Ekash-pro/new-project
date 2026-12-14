<?php
require_once __DIR__ . '/includes/bootstrap.php';

$roleSlug = $_SESSION['vc_role'] ?? null;
logout_user($pdo);
session_start();
set_flash('info', 'You have been securely signed out.');
redirect(role_login_url($roleSlug));
