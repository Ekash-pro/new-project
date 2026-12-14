<?php
require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/includes/functions.php';
http_response_code(404);
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>404 Not Found — VoteChain</title>
  <link rel="icon" type="image/svg+xml" href="<?= e(url('assets/images/favicon.svg')) ?>">
  <link rel="stylesheet" href="<?= e(url('assets/css/style.css')) ?>">
</head>
<body style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1.5rem;">
  <div class="card" style="max-width:480px;text-align:center;padding:2.5rem;">
    <div class="badge badge-warning" style="margin-bottom:1rem;">Error 404</div>
    <h1>Page Not Found</h1>
    <p style="color:var(--vc-muted);margin-bottom:1.5rem;">
      The election page or resource you requested could not be located.
    </p>
    <a href="<?= e(url('index.php')) ?>" class="btn btn-primary">Back to VoteChain</a>
  </div>
</body>
</html>
