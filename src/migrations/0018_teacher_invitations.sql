ALTER TABLE invitations ADD COLUMN account_type TEXT NOT NULL DEFAULT 'student'
  CHECK (account_type = 'student' OR (account_type = 'teacher' AND role = 'member'));

ALTER TABLE users ADD COLUMN is_teacher INTEGER NOT NULL DEFAULT 0
  CHECK (is_teacher IN (0, 1));
