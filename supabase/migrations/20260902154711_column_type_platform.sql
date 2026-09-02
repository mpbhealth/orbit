-- Wave 1 Slice 1: additive column types for Monday Work Management.
-- New values are not referenced in this transaction (Postgres enum rule).
-- Rollback: hide types in COLUMN_PLATFORM_NEW_TYPES_ENABLED; do not drop enum values.

ALTER TYPE column_type ADD VALUE IF NOT EXISTS 'long_text';
ALTER TYPE column_type ADD VALUE IF NOT EXISTS 'dropdown';
ALTER TYPE column_type ADD VALUE IF NOT EXISTS 'email';
ALTER TYPE column_type ADD VALUE IF NOT EXISTS 'phone';
ALTER TYPE column_type ADD VALUE IF NOT EXISTS 'file';
ALTER TYPE column_type ADD VALUE IF NOT EXISTS 'rating';
ALTER TYPE column_type ADD VALUE IF NOT EXISTS 'timeline';
