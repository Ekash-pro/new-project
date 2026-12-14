<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';

$loginPortal = [
    'role' => 'admin',
    'key' => 'admin',
    'title' => 'Administrator Login',
    'subtitle' => 'Authorized institutional governance & election oversight access.',
    'portal_badge' => 'Admin Portal',
    'showcase_badge' => 'Administrative Control Plane',
    'showcase_title' => 'Election Governance & Audit Oversight',
    'showcase_desc' => 'Create and schedule elections, verify voter rosters, approve candidates, monitor live turnout, and publish audited results.',
    'identifier_placeholder' => 'e.g. admin@votechain.edu or ADM-0001',
    'accent_gradient' => 'background: linear-gradient(155deg, #0F172A 0%, #1E293B 55%, #4338CA 100%);',
    'form_action' => url('admin/login.php'),
];

include dirname(__DIR__) . '/includes/views/login_view.php';
