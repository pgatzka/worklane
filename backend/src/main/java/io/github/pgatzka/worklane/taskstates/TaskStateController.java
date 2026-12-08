package io.github.pgatzka.worklane.taskstates;

import io.github.pgatzka.worklane.security.CurrentUser;
import io.github.pgatzka.worklane.users.User;
import jakarta.validation.Valid;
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

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/task-states")
@RequiredArgsConstructor
class TaskStateController {

    private final TaskStateService states;

    @GetMapping
    List<TaskState> list(@RequestParam UUID project) {
        return states.list(project);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    TaskState create(@Valid @RequestBody CreateTaskStateRequest state, @CurrentUser User user) {
        return states.create(state, user.id());
    }

    @PatchMapping("/{key}")
    TaskState change(@PathVariable UUID key, @Valid @RequestBody ChangeTaskStateRequest change,
                     @CurrentUser User user) {
        return states.change(key, change, user.id());
    }

    @DeleteMapping("/{key}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID key) {
        states.delete(key);
    }

}
