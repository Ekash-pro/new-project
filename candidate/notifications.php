<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['candidate']);
$pageTitle = 'Election Announcements';
$activeNav = 'notifications';
include dirname(__DIR__) . '/includes/header.php';
include dirname(__DIR__) . '/includes/views/notifications_view.php';
include dirname(__DIR__) . '/includes/footer.php';
