<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['election_officer']);
$pageTitle = 'Notifications';
$activeNav = 'notifications';
include dirname(__DIR__) . '/includes/header.php';
include dirname(__DIR__) . '/includes/views/notifications_view.php';
include dirname(__DIR__) . '/includes/footer.php';
