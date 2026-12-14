<?php
/**
 * VoteChain Append-Only Audit Trail Helper
 * Never logs passwords, session secrets, biometric templates, or ballot selections.
 */

declare(strict_types=1);

function log_audit(
    PDO $pdo,
    ?int $userId,
    string $actionType,
    ?string $entityType = null,
    ?string $entityId = null,
    ?string $details = null,
    string $status = 'success'
): void {
    try {
        $safeDetails = $details !== null ? mb_substr($details, 0, 490) : null;
        $ua = substr((string)($_SERVER['HTTP_USER_AGENT'] ?? 'CLI'), 0, 250);
        $ip = client_ip();

        $stmt = $pdo->prepare("
            INSERT INTO audit_logs
                (user_id, action_type, entity_type, entity_id, details, ip_address, user_agent, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $userId,
            strtoupper(substr($actionType, 0, 80)),
            $entityType ? substr($entityType, 0, 60) : null,
            $entityId ? substr($entityId, 0, 64) : null,
            $safeDetails,
            $ip,
            $ua,
            in_array($status, ['success', 'failure', 'warning'], true) ? $status : 'success',
        ]);
    } catch (Throwable $e) {
        error_log('[VoteChain Audit Error] ' . $e->getMessage());
    }
}
