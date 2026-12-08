-- What a task state can stand for. The order of the values is the order of
-- the states, from not started to finished.
CREATE TYPE worklane.task_state_type AS ENUM ('open', 'in_progress', 'done');
