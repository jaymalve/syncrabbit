use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Key, Nonce};
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;

const IV_LENGTH: usize = 12;
const TAG_LENGTH: usize = 16;

pub struct Decryptor {
    cipher: Aes256Gcm,
}

impl Decryptor {
    /// Create from base64-encoded 32-byte key (same as SYNCRABBIT_ENCRYPTION_KEY env).
    pub fn from_base64(key_b64: &str) -> anyhow::Result<Self> {
        let key_bytes = BASE64.decode(key_b64)?;
        anyhow::ensure!(
            key_bytes.len() == 32,
            "encryption key must be 32 bytes, got {}",
            key_bytes.len()
        );
        let key = Key::<Aes256Gcm>::from_slice(&key_bytes);
        let cipher = Aes256Gcm::new(key);
        Ok(Self { cipher })
    }

    /// Decrypt a value encrypted by the Express crypto.ts `encryptDatabaseUrl` function.
    /// Input format: base64(iv[12] + tag[16] + ciphertext)
    ///
    /// Note: Express packs as iv + tag + ciphertext, but aes-gcm expects ciphertext + tag.
    pub fn decrypt(&self, packed_b64: &str) -> anyhow::Result<String> {
        let buf = BASE64.decode(packed_b64)?;
        anyhow::ensure!(
            buf.len() >= IV_LENGTH + TAG_LENGTH,
            "encrypted data too short"
        );

        let iv = &buf[..IV_LENGTH];
        let tag = &buf[IV_LENGTH..IV_LENGTH + TAG_LENGTH];
        let ciphertext = &buf[IV_LENGTH + TAG_LENGTH..];

        // aes-gcm expects ciphertext + tag appended
        let mut ct_with_tag = ciphertext.to_vec();
        ct_with_tag.extend_from_slice(tag);

        let nonce = Nonce::from_slice(iv);
        let plaintext = self
            .cipher
            .decrypt(nonce, ct_with_tag.as_ref())
            .map_err(|e| anyhow::anyhow!("decryption failed: {}", e))?;

        Ok(String::from_utf8(plaintext)?)
    }
}
