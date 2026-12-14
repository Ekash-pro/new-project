<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';

$loginPortal = [
    'role' => 'voter',
    'key' => 'voter',
    'title' => 'User / Voter Login',
    'subtitle' => 'Sign in to view eligible elections, cast your ballot, and inspect published results.',
    'portal_badge' => 'Voter Portal',
    'showcase_badge' => 'Verified Voter Booth',
    'showcase_title' => 'Private, Verifiable Ballot Casting',
    'showcase_desc' => 'Your identity is verified solely for eligibility. Submitted ballots are stored anonymously with zero link to your Voter ID.',
    'identifier_placeholder' => 'e.g. voter1@votechain.edu or VOT-1001',
    'accent_gradient' => 'background: linear-gradient(155deg, #101828 0%, #1D4ED8 60%, #4F46E5 100%);',
    'form_action' => url('voter/login.php'),
];

include dirname(__DIR__) . '/includes/views/login_view.php';
