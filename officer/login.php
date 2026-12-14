<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';

$loginPortal = [
    'role' => 'election_officer',
    'key' => 'officer',
    'title' => 'Election Officer Login',
    'subtitle' => 'Sign in to supervise assigned elections, verify voter eligibility, and monitor turnout.',
    'portal_badge' => 'Officer Portal',
    'showcase_badge' => 'Election Commission Desk',
    'showcase_title' => 'Real-Time Election Supervision',
    'showcase_desc' => 'Verify voter eligibility rosters and monitor live participation rates across assigned institutional elections.',
    'identifier_placeholder' => 'e.g. officer@votechain.edu or OFF-0001',
    'accent_gradient' => 'background: linear-gradient(155deg, #0F172A 0%, #0F766E 65%, #1D4ED8 100%);',
    'form_action' => url('officer/login.php'),
];

include dirname(__DIR__) . '/includes/views/login_view.php';
