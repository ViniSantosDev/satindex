CREATE TABLE satindex_users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    issuer VARCHAR(1024) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    UNIQUE (issuer, subject)
);

CREATE TABLE receipts (
    owner_id BIGINT NOT NULL REFERENCES satindex_users(id),
    id UUID NOT NULL,
    purchase_date DATE NOT NULL,
    btc_price NUMERIC CHECK (btc_price > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL CHECK (version > 0),
    payload_hash VARCHAR(64) NOT NULL,
    PRIMARY KEY (owner_id, id)
);

CREATE TABLE receipt_items (
    owner_id BIGINT NOT NULL,
    receipt_id UUID NOT NULL,
    position INTEGER NOT NULL CHECK (position >= 0),
    name VARCHAR(80) NOT NULL,
    quantity NUMERIC NOT NULL CHECK (quantity > 0),
    total NUMERIC NOT NULL CHECK (total > 0),
    product VARCHAR(80),
    unit VARCHAR(2),
    pack_size NUMERIC,
    PRIMARY KEY (owner_id, receipt_id, position),
    FOREIGN KEY (owner_id, receipt_id) REFERENCES receipts(owner_id, id) ON DELETE CASCADE,
    CHECK ((unit IS NULL AND pack_size IS NULL) OR
           (unit IS NOT NULL AND unit IN ('kg', 'g', 'L', 'mL', 'un') AND pack_size IS NOT NULL AND pack_size > 0))
);
