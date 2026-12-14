<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['candidate']);
$pageTitle = 'Candidate Profile';
$activeNav = 'profile';
include dirname(__DIR__) . '/includes/header.php';
include dirname(__DIR__) . '/includes/views/profile_view.php';
include dirname(__DIR__) . '/includes/footer.php';
