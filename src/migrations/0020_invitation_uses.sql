ALTER TABLE invitations ADD COLUMN max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses BETWEEN 1 AND 500);
ALTER TABLE invitations ADD COLUMN label TEXT NOT NULL DEFAULT '';

-- The ledger is authoritative for all recipients. Keep used_by as the final
-- recipient only when a link is full, for compatibility with old clients.
CREATE TABLE invitation_uses (
  invitation_id TEXT NOT NULL REFERENCES invitations(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  used_at TEXT NOT NULL,
  PRIMARY KEY (invitation_id, user_id)
);
CREATE INDEX idx_invitation_uses_user ON invitation_uses(user_id);
INSERT INTO invitation_uses (invitation_id, user_id, used_at)
SELECT i.id, u.id, u.created_at FROM invitations i JOIN users u ON u.id = i.used_by;
