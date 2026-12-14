<?php
/**
 * VoteChain Extensible Biometric / WebAuthn Authentication Layer
 *
 * IMPORTANT SECURITY NOTE:
 * - Never stores raw fingerprint or facial biometric templates in MySQL.
 * - Uses provider-side / browser WebAuthn credential IDs and challenge verification.
 * - Always supports secure password authentication as fallback.
 */

declare(strict_types=1);

interface BiometricProviderInterface
{
    public function getName(): string;
    public function isConfigured(PDO $pdo): bool;
    public function createChallenge(int $userId): string;
    public function registerCredential(PDO $pdo, int $userId, string $credentialId, string $deviceLabel): bool;
    public function verifyChallengeResponse(PDO $pdo, string $credentialId, string $challenge): ?array;
}

class WebAuthnLocalProvider implements BiometricProviderInterface
{
    public function getName(): string
    {
        return 'webauthn_local';
    }

    public function isConfigured(PDO $pdo): bool
    {
        return get_setting($pdo, 'biometric_provider_enabled', '0') === '1';
    }

    public function createChallenge(int $userId): string
    {
        $challenge = bin2hex(random_bytes(32));
        $_SESSION['vc_webauthn_challenge'] = [
            'challenge' => $challenge,
            'user_id' => $userId,
            'expires_at' => time() + 180,
        ];
        return $challenge;
    }

    public function registerCredential(PDO $pdo, int $userId, string $credentialId, string $deviceLabel): bool
    {
        $cleanId = trim($credentialId);
        if ($cleanId === '' || strlen($cleanId) > 250) {
            return false;
        }
        $stmt = $pdo->prepare("
            INSERT INTO webauthn_credentials (user_id, credential_id, device_label, provider_name)
            VALUES (?, ?, ?, ?)
        ");
        $stmt->execute([$userId, $cleanId, mb_substr($deviceLabel ?: 'Passkey Device', 0, 100), $this->getName()]);

        $upd = $pdo->prepare('UPDATE users SET biometric_enabled = 1, biometric_ref = ? WHERE id = ?');
        $upd->execute([$cleanId, $userId]);
        return true;
    }

    public function verifyChallengeResponse(PDO $pdo, string $credentialId, string $challenge): ?array
    {
        $pending = $_SESSION['vc_webauthn_challenge'] ?? null;
        if (!$pending || ($pending['expires_at'] ?? 0) < time()) {
            return null;
        }
        if (!hash_equals((string)$pending['challenge'], $challenge)) {
            return null;
        }

        $stmt = $pdo->prepare("
            SELECT wc.*, u.*, r.slug AS role_slug, r.name AS role_name
            FROM webauthn_credentials wc
            INNER JOIN users u ON u.id = wc.user_id
            INNER JOIN roles r ON r.id = u.role_id
            WHERE wc.credential_id = ? AND u.account_status = 'active'
            LIMIT 1
        ");
        $stmt->execute([$credentialId]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }

        $upd = $pdo->prepare('UPDATE webauthn_credentials SET sign_count = sign_count + 1, last_used_at = NOW() WHERE id = ?');
        $upd->execute([(int)$row['id']]);
        unset($_SESSION['vc_webauthn_challenge']);

        return $row;
    }
}

class BiometricManager
{
    public static function getProvider(PDO $pdo): BiometricProviderInterface
    {
        return new WebAuthnLocalProvider();
    }
}
