package io.github.pgatzka.worklane.security;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.view.RedirectView;

/**
 * Where the frontend sends the browser when the session ended. The path needs
 * a signed-in account, so the browser passes through Keycloak before it gets
 * here and goes back to its page.
 */
@Controller
class SignInController {

    @GetMapping("/sign-in")
    RedirectView signIn(@RequestParam(defaultValue = "/") String to) {
        // Only a path of this app: "//host" and "/\host" lead to other sites.
        boolean local = to.matches("/(?![/\\\\])[^\\\\\\p{Cntrl}]*");
        var redirect = new RedirectView(local ? to : "/");
        redirect.setExpandUriTemplateVariables(false);
        return redirect;
    }

}
