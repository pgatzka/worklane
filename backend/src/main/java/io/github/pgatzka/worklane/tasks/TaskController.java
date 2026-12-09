package io.github.pgatzka.worklane.tasks;

import io.github.pgatzka.worklane.security.CurrentUser;
import io.github.pgatzka.worklane.users.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/tasks")
@RequiredArgsConstructor
class TaskController {

    private final TaskService tasks;

    @GetMapping
    TaskPage list(@RequestParam(required = false) UUID project, @RequestParam(required = false) String cursor,
                  @RequestParam(defaultValue = "50") @Min(1) @Max(100) int limit) {
        return tasks.list(project, cursor, limit);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    TaskDetails create(@Valid @RequestBody CreateTaskRequest task, @CurrentUser User user) {
        return tasks.create(task, user.id());
    }

    @GetMapping("/{key}")
    TaskDetails get(@PathVariable UUID key) {
        return tasks.get(key);
    }

    @PatchMapping("/{key}")
    TaskDetails change(@PathVariable UUID key, @Valid @RequestBody ChangeTaskRequest change, @CurrentUser User user) {
        return tasks.change(key, change, user.id());
    }

    @DeleteMapping("/{key}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID key) {
        tasks.delete(key);
    }

}
