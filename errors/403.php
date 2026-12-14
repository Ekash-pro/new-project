<?php
require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/includes/functions.php';
http_response_code(403);
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>403 Forbidden — VoteChain</title>
  <link rel="icon" type="image/svg+xml" href="<?= e(url('assets/images/favicon.svg')) ?>">
  <link rel="stylesheet" href="<?= e(url('assets/css/style.css')) ?>">
</head>
<body style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1.5rem;">
  <div class="card" style="max-width:480px;text-align:center;padding:2.5rem;">
    <div class="badge badge-danger" style="margin-bottom:1rem;">Error 403</div>
    <h1>Access Restricted</h1>
    <p style="color:var(--vc-muted);margin-bottom:1.5rem;">
      You do not have the required permissions to view this resource or your security token expired.
    </p>
    <div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;">
      <a href="<?= e(url('index.php')) ?>" class="btn btn-outline">Return Home</a>
      <a href="<?= e(url('login.php')) ?>" class="btn btn-primary">Sign In</a>
    </div>
  </div>
</body>
</html>
