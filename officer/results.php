<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['election_officer']);
$pageTitle = 'Published Election Results';
$activeNav = 'results';
include dirname(__DIR__) . '/includes/header.php';
include dirname(__DIR__) . '/includes/views/results_view.php';
include dirname(__DIR__) . '/includes/footer.php';
