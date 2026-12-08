CREATE OR REPLACE TRIGGER set_audit_columns
    BEFORE UPDATE
    ON worklane.users
    FOR EACH ROW
EXECUTE FUNCTION worklane.set_audit_columns();
