package io.github.pgatzka.worklane.users.sync;

import io.github.pgatzka.worklane.security.KeycloakProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Reads the accounts of the realm through the admin API of Keycloak. */
@Component
class KeycloakAccounts {

    private static final int PAGE = 100;

    private final KeycloakProperties keycloak;

    private final RestClient http;

    @Autowired
    KeycloakAccounts(KeycloakProperties keycloak) {
        this(keycloak, RestClient.builder().requestFactory(requestFactory()));
    }

    KeycloakAccounts(KeycloakProperties keycloak, RestClient.Builder http) {
        this.keycloak = keycloak;
        this.http = http.build();
    }

    List<KeycloakAccount> list() {
        String token = token();
        List<KeycloakAccount> accounts = new ArrayList<>();
        List<KeycloakAccount> page;
        do {
            page = http.get()
                    .uri(keycloak.adminApi() + "/users?briefRepresentation=true&first={first}&max={max}",
                            accounts.size(), PAGE)
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve()
                    .requiredBody(new ParameterizedTypeReference<>() {
                    });
            accounts.addAll(page);
        } while (page.size() == PAGE);
        return accounts;
    }

    private String token() {
        var form = new LinkedMultiValueMap<String, String>();
        form.add("grant_type", "client_credentials");
        form.add("client_id", keycloak.sync().clientId());
        form.add("client_secret", keycloak.sync().clientSecret());
        Map<String, Object> answer = http.post()
                .uri(keycloak.endpoint("token"))
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .requiredBody(new ParameterizedTypeReference<>() {
                });
        return (String) answer.get("access_token");
    }

    private static JdkClientHttpRequestFactory requestFactory() {
        var factory = new JdkClientHttpRequestFactory();
        factory.setReadTimeout(Duration.ofSeconds(10));
        return factory;
    }

}
