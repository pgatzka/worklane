package io.github.pgatzka.worklane.tasktypes;

import io.github.pgatzka.worklane.security.CurrentUser;
import io.github.pgatzka.worklane.users.User;
import io.github.pgatzka.worklane.workflows.WorkflowRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/task-types")
@RequiredArgsConstructor
class TaskTypeController {

    private final TaskTypeService types;

    @GetMapping
    List<TaskType> list(@RequestParam UUID project) {
        return types.list(project);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    TaskType create(@Valid @RequestBody CreateTaskTypeRequest type, @CurrentUser User user) {
        return types.create(type, user.id());
    }

    @PatchMapping("/{key}")
    TaskType change(@PathVariable UUID key, @Valid @RequestBody ChangeTaskTypeRequest change, @CurrentUser User user) {
        return types.change(key, change, user.id());
    }

    @PutMapping("/{key}/workflow")
    TaskType changeWorkflow(@PathVariable UUID key, @Valid @RequestBody WorkflowRequest workflow,
                            @CurrentUser User user) {
        return types.changeWorkflow(key, workflow, user.id());
    }

    @DeleteMapping("/{key}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID key) {
        types.delete(key);
    }

}
