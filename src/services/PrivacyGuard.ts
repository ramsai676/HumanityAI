// src/services/PrivacyGuard.ts
/**
 * Privacy Guard ensures ephemeral memory blocks are wiped and not stored.
 */
export class EphemeralMemory {
  private content: string | null;

  constructor(content: string) {
    this.content = content;
  }

  get(): string {
    return this.content || '';
  }

  clear() {
    // Overwrite safely
    this.content = null;
  }
}
