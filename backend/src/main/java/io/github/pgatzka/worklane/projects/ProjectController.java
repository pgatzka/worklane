package io.github.pgatzka.worklane.projects;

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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
@RequiredArgsConstructor
class ProjectController {

    private final ProjectService projects;

    @GetMapping
    List<Project> list(@CurrentUser User user) {
        return projects.list(user.id());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Project create(@Valid @RequestBody CreateProjectRequest project, @CurrentUser User user) {
        return projects.create(project, user.id());
    }

    @PatchMapping("/{key}")
    Project change(@PathVariable UUID key, @Valid @RequestBody ChangeProjectRequest change, @CurrentUser User user) {
        return projects.change(key, change, user.id());
    }

    @DeleteMapping("/{key}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID key) {
        projects.delete(key);
    }

    @PutMapping("/{key}/favorite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void addFavorite(@PathVariable UUID key, @CurrentUser User user) {
        projects.setFavorite(key, true, user.id());
    }

    @DeleteMapping("/{key}/favorite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeFavorite(@PathVariable UUID key, @CurrentUser User user) {
        projects.setFavorite(key, false, user.id());
    }

}
