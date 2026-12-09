package io.github.pgatzka.worklane.users;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Every account: an active one can get tasks, the others may still have some. */
@RestController
@RequiredArgsConstructor
class AssigneeController {

    private final UserService users;

    @GetMapping("/api/assignees")
    List<Account> list() {
        return users.list();
    }

}
