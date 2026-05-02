-- ============================================================
--  Macro Argentina Dashboard — Supabase Schema
-- ============================================================

-- Series catalog
CREATE TABLE IF NOT EXISTS series (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    api_id_excel    TEXT UNIQUE,           -- Excel API ID (e.g., "89.1_TICA_0_0_26")
    id_api          TEXT,                  -- BCRA numeric API ID (e.g., "7935")
    nombre          TEXT NOT NULL,
    categoria       TEXT NOT NULL,
    subcategoria    TEXT,
    unidad          TEXT,
    frecuencia      TEXT NOT NULL CHECK (frecuencia IN ('diaria', 'mensual')),
    fuente          TEXT NOT NULL CHECK (fuente IN ('excel_bcra', 'api_bcra', 'ambas')),
    activa          BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Data values (tidy / long format)
CREATE TABLE IF NOT EXISTS datos (
    serie_id    UUID NOT NULL REFERENCES series(id) ON DELETE CASCADE,
    fecha       DATE NOT NULL,
    valor       NUMERIC,
    PRIMARY KEY (serie_id, fecha)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_datos_serie_fecha ON datos (serie_id, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_series_categoria  ON series (categoria);
CREATE INDEX IF NOT EXISTS idx_series_activa     ON series (activa) WHERE activa = true;
CREATE INDEX IF NOT EXISTS idx_series_id_api     ON series (id_api) WHERE id_api IS NOT NULL;

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_series_updated_at
    BEFORE UPDATE ON series
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Enable Realtime on datos table
ALTER PUBLICATION supabase_realtime ADD TABLE datos;
