package io.github.pgatzka.worklane.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param url the address of Keycloak, as the browser and this app reach it
 */
@ConfigurationProperties("worklane.keycloak")
public record KeycloakProperties(String url, String realm, String clientId, String clientSecret,
                                 Sync sync) {

    /** The client that may read the accounts of the realm. */
    public record Sync(String clientId, String clientSecret) {
    }

    public String issuer() {
        return url + "/realms/" + realm;
    }

    /** Address of an endpoint of OpenID Connect, such as {@code token}. */
    public String endpoint(String name) {
        return issuer() + "/protocol/openid-connect/" + name;
    }

    public String accountConsole() {
        return issuer() + "/account/";
    }

    public String adminApi() {
        return url + "/admin/realms/" + realm;
    }

    public String adminConsole() {
        return url + "/admin/" + realm + "/console/";
    }

}
