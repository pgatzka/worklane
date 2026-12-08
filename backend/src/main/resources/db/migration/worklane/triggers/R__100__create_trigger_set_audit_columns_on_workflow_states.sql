CREATE OR REPLACE TRIGGER set_audit_columns
    BEFORE UPDATE
    ON worklane.workflow_states
    FOR EACH ROW
EXECUTE FUNCTION worklane.set_audit_columns();
