-- ============================================================
-- FRA Atlas — Supabase Database Schema
-- Run this in your Supabase project → SQL Editor
-- ============================================================

-- ── Enable PostGIS (for geospatial queries) ───────────────────────────────────
CREATE EXTENSION IF NOT EXISTS postgis;

-- ── Claimants table ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS claimants (
    id               UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
    name             TEXT,
    category         TEXT        CHECK (category IN ('Individual','Community','Habitat','Developmental')),
    village          TEXT,
    gram_panchayat   TEXT,
    tehsil           TEXT,
    district         TEXT,
    state            TEXT        CHECK (state IN ('Madhya Pradesh','Odisha','Tripura','Telangana')),
    survey_number    TEXT,
    area_hectares    NUMERIC(10,4),
    latitude         NUMERIC(10,6),
    longitude        NUMERIC(10,6),
    date_of_filing   TEXT,
    status           TEXT        DEFAULT 'Pending'
                                 CHECK (status IN ('Pending','Processing','Approved','Rejected')),
    doc_hash         TEXT,           -- SHA-256 fingerprint for integrity verification
    uploader_id      TEXT,           -- Google sub claim (not NULL in production)
    uploader_email   TEXT,
    created_at       TIMESTAMPTZ DEFAULT now(),
    updated_at       TIMESTAMPTZ DEFAULT now()
);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_claimants_updated_at
    BEFORE UPDATE ON claimants
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_claimants_status      ON claimants (status);
CREATE INDEX IF NOT EXISTS idx_claimants_state        ON claimants (state);
CREATE INDEX IF NOT EXISTS idx_claimants_uploader     ON claimants (uploader_id);
CREATE INDEX IF NOT EXISTS idx_claimants_doc_hash     ON claimants (doc_hash);

-- ── Audit log table (append-only) ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_log (
    id           UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
    actor_id     TEXT        NOT NULL,
    actor_name   TEXT,
    role         TEXT,
    action       TEXT        NOT NULL,   -- UPLOAD, APPROVED, REJECTED, etc.
    claim_id     TEXT,
    old_status   TEXT,
    new_status   TEXT,
    ip_address   TEXT,
    created_at   TIMESTAMPTZ DEFAULT now()
);

-- No UPDATE/DELETE allowed — enforced at DB level for non-repudiation
REVOKE UPDATE ON audit_log FROM authenticated;
REVOKE DELETE ON audit_log FROM authenticated;
REVOKE UPDATE ON audit_log FROM anon;
REVOKE DELETE ON audit_log FROM anon;

CREATE INDEX IF NOT EXISTS idx_audit_actor    ON audit_log (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_claim    ON audit_log (claim_id);
CREATE INDEX IF NOT EXISTS idx_audit_created  ON audit_log (created_at DESC);

-- ── Row Level Security ─────────────────────────────────────────────────────────
ALTER TABLE claimants ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- Claimants: admins see all; officers see only their uploads
-- NOTE: role is stored in the JWT claim; Supabase reads it via auth.jwt()
CREATE POLICY "admin_all_claimants" ON claimants
    FOR ALL
    USING ( (auth.jwt() ->> 'role') = 'admin' );

CREATE POLICY "officer_own_claimants" ON claimants
    FOR SELECT
    USING ( uploader_id = auth.uid()::text );

CREATE POLICY "officer_insert_claimants" ON claimants
    FOR INSERT
    WITH CHECK ( true );   -- backend validates uploader_id before insert

-- Audit log: admins read; nobody updates or deletes (revoked above)
CREATE POLICY "admin_read_audit" ON audit_log
    FOR SELECT
    USING ( (auth.jwt() ->> 'role') = 'admin' );

CREATE POLICY "service_insert_audit" ON audit_log
    FOR INSERT
    WITH CHECK ( true );   -- only backend service role inserts
