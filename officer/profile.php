<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['election_officer']);
$pageTitle = 'Officer Profile';
$activeNav = 'profile';
include dirname(__DIR__) . '/includes/header.php';
include dirname(__DIR__) . '/includes/views/profile_view.php';
include dirname(__DIR__) . '/includes/footer.php';
