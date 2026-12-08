-- For a BEFORE UPDATE trigger. An update that changes something gets the
-- time of the database; one that changes nothing leaves no trace. The
-- arguments of the trigger name further columns that do not count as a
-- change.
CREATE OR REPLACE FUNCTION worklane.set_audit_columns() RETURNS TRIGGER AS
$$
DECLARE
    ignored TEXT[] := ARRAY ['updated_at', 'updated_by'] || tg_argv;
BEGIN
    IF to_jsonb(new) - ignored IS DISTINCT FROM to_jsonb(old) - ignored THEN
        new.updated_at = NOW();
    ELSE
        new.updated_at = old.updated_at;
        new.updated_by = old.updated_by;
    END IF;
    RETURN new;
END;
$$ LANGUAGE plpgsql;
