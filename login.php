<?php
require_once __DIR__ . '/includes/bootstrap.php';

$loginPortal = [
    'role' => null,
    'key' => 'all',
    'title' => 'Sign In to VoteChain',
    'subtitle' => 'Access your Voter, Candidate, Election Officer, or Administrator workspace.',
    'portal_badge' => 'Unified Portal',
    'showcase_badge' => 'Institutional Governance Portal',
    'showcase_title' => 'Secure, Role-Aware Election Access',
    'showcase_desc' => 'Sign in with your institutional email or Voter/Staff ID, or choose a dedicated portal tab for Voter, Candidate, Admin, or Officer access.',
    'identifier_placeholder' => 'e.g. voter1@votechain.edu or ADM-0001',
    'form_action' => url('login.php'),
];

include __DIR__ . '/includes/views/login_view.php';
