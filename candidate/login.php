<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';

$loginPortal = [
    'role' => 'candidate',
    'key' => 'candidate',
    'title' => 'Candidate Portal Login',
    'subtitle' => 'Sign in to update your candidate biography, manifesto, and view election announcements.',
    'portal_badge' => 'Candidate Portal',
    'showcase_badge' => 'Nominee Workspace',
    'showcase_title' => 'Present Your Manifesto to Voters',
    'showcase_desc' => 'Keep your candidate profile accurate, track assigned elections, and review certified official results upon publication.',
    'identifier_placeholder' => 'e.g. candidate1@votechain.edu or CAN-2001',
    'accent_gradient' => 'background: linear-gradient(155deg, #101828 0%, #312E81 55%, #0284C7 100%);',
    'form_action' => url('candidate/login.php'),
];

include dirname(__DIR__) . '/includes/views/login_view.php';
