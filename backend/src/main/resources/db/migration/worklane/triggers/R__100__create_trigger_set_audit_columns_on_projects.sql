-- Creating a task raises the counter; that is no change of the project.
CREATE OR REPLACE TRIGGER set_audit_columns
    BEFORE UPDATE
    ON worklane.projects
    FOR EACH ROW
EXECUTE FUNCTION worklane.set_audit_columns('task_counter');
