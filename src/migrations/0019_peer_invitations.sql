-- Existing invitations keep the staff approval workflow.
ALTER TABLE invitations ADD COLUMN is_peer INTEGER NOT NULL DEFAULT 0 CHECK (is_peer IN (0,1));
ALTER TABLE invitations ADD COLUMN review_reason TEXT;
CREATE INDEX IF NOT EXISTS idx_invitations_sponsor ON invitations(created_by, created_at);
CREATE INDEX IF NOT EXISTS idx_invitations_recipient ON invitations(used_by);
